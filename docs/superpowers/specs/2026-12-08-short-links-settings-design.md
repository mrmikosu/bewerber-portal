# Kurze Public-Links & App-Einstellungen — Design

## Goal

Öffentliche Mappe- und QR-Links kürzer machen (bessere QR-Lesbarkeit auf Druckkarten) und eine Settings-Seite bereitstellen: globale Basis-URL (Admin), Account (Name/E-Mail), Passwort ändern, überall abmelden, einmalige Token-Migration.

## Decisions

- Token-Format: `newToken()` = 16 Bytes → Base64url (~22 Zeichen) statt 32 Bytes Hex (64 Zeichen); Entropy ≈ 128 Bit, weiterhin unguessable
- Pfade bleiben `/m/[token]` und `/q/[token]`; nur der Token wird kürzer
- Lookup weiter über `hashToken` / `tokenHash`; `publicToken` speichert den Klartext-Token für Anzeige/Reuse
- Globale `baseUrl` in DB-Singleton `AppSettings` (Fallback: `APP_URL` → Request-Origin)
- Nur Admin darf `baseUrl` und Token-Migration ausführen (`User.isAdmin`)
- Bootstrap: existiert noch kein Admin, wird der erste User (oder der erste Login ohne Admin) Admin
- Einmalige Migration aller aktiven Publications + QrCodes auf kurze Tokens; alte lange Tokens danach ungültig
- Gedruckte Kurzinfo-PDFs werden **nicht** automatisch neu gerendert → UI-Hinweis: Serien neu erzeugen
- „Überall abmelden“ über `User.sessionVersion` im JWT (`sv`); Erhöhung invalidiert alle bestehenden Cookies
- Account-Änderungen (displayName, email, password) für den eigenen User

## Surfaces

- `/app/einstellungen` — neue Seite; Nav-Link „Einstellungen“
  - **App (nur Admin):** Basis-URL speichern; Button „Aktive Links jetzt kürzen“ mit Bestätigung
  - **Account (jeder):** Anzeigename, E-Mail, Passwort (aktuell + neu + Wiederholung), „Überall abmelden“
- Bestehende Publish-/Generate-Flows: absolute URLs über `resolveAppOrigin()` statt nur Request-Origin

## Data

### `AppSettings` (Singleton, `id = "default"`)

| Feld | Typ | Rolle |
|------|-----|--------|
| `id` | String | fest `"default"` |
| `baseUrl` | String? | Absolute Origin ohne Trailing-Slash, z. B. `https://mappe.example.de` |
| `updatedAt` | DateTime | |
| `updatedByUserId` | String? | Audit |

### `User` Erweiterungen

| Feld | Typ | Rolle |
|------|-----|--------|
| `isAdmin` | Boolean `@default(false)` | App-Settings + Migration |
| `sessionVersion` | Int `@default(0)` | JWT-Invalidierung |

### Token-Migration (Laufzeit, kein neues Modell)

1. Alle `PortfolioPublication` mit `status = published`: neuen kurzen Token erzeugen, `tokenHash` + `publicToken` setzen, Snapshot-HTML und Medienordner von altem auf neuen Token-Namen umbenennen
2. Alle `QrCode` mit `status = active`: neuen kurzen Token + `tokenHash`; zugehörige SVG-Dateien ggf. umbenennen falls tokenbasiert
3. Ergebnisbericht: Anzahl migriert / Fehler (fehlende Dateien loggen, Rest fortsetzen)
4. Alte Klartext-Tokens danach 404

## APIs

| Route | Auth | Zweck |
|-------|------|--------|
| `GET /api/settings/app` | Session | `{ base_url, is_admin, fallback_origin }` |
| `PATCH /api/settings/app` | Admin | Body `{ base_url }`; Validierung siehe unten |
| `POST /api/settings/migrate-short-tokens` | Admin | Einmalige Migration; Response mit Counts |
| `GET /api/settings/account` | Session | `{ display_name, email, is_admin }` |
| `PATCH /api/settings/account` | Session | `{ display_name?, email? }`; E-Mail unique → 409; bei E-Mail-Wechsel `emailVerifiedAt = null` |
| `POST /api/settings/password` | Session | `{ current_password, new_password }` |
| `POST /api/settings/logout-all` | Session | `sessionVersion++`, Session-Cookie löschen |

### `resolveAppOrigin(req?)`

Priorität: `AppSettings.baseUrl` → `process.env.APP_URL` → `new URL(req.url).origin` (wenn Request vorhanden) → `http://localhost:3000`.

Verwenden in: Mappe GET/POST (public_url), Kurzinfo-Generate (QR-Ziel-URLs), und allen weiteren Stellen, die absolute Public-URLs bauen.

### Session

- JWT-Payload um `sv: number` erweitern (bei Login/Create aus `User.sessionVersion`)
- `getSession()`: nach Verify `User.sessionVersion` laden; Mismatch → `null`
- Cookies ohne `sv` als Version `0` behandeln

### Validierung `baseUrl`

- Muss mit `http://` oder `https://` beginnen
- Kein Pfad außer `/`, kein Query, kein Hash
- Speichern ohne Trailing-Slash
- Ungültig → 400

### Token-Routen

Mindestlänge in `/m/[token]`, `/q/[token]` und verwandten Checks an das neue Format anpassen (Base64url ~22 Zeichen; ablehnen nur bei offensichtlich zu kurz, z. B. `< 16`).

## Error handling

| Fall | Verhalten |
|------|-----------|
| Nicht-Admin patched App / Migration | 403 |
| Ungültige `baseUrl` | 400 |
| Falsches aktuelles Passwort | 401 |
| Neue Passwörter matchen nicht / zu kurz (min. 8) | 400 |
| E-Mail bereits vergeben | 409 |
| Migration: fehlende Snapshot-Datei | Eintrag überspringen + Fehlerliste; Rest fortsetzen |
| JWT mit veralteter `sv` | wie ausgeloggt |

## Out of scope

- Custom Domains pro Bewerber
- Automatisches Neu-Generieren aller Druckkarten-PDFs nach Migration
- Rollenmodell über ein einzelnes Admin-Flag hinaus
- Shortener-Domain / externe URL-Shortener
- Schreiben der `.env`-Datei aus der UI

## Test plan

- [ ] `newToken()` Länge/Charset Base64url; Hash-Lookup unverändert
- [ ] `resolveAppOrigin()` Priorität DB → env → request
- [ ] Non-Admin: PATCH app / migrate → 403; Admin → 200
- [ ] Passwort ändern; alte Session nach logout-all ungültig
- [ ] Account E-Mail-Konflikt → 409
- [ ] Migration: aktive Publication + QrCode haben kurze Tokens; Dateien umbenannt; alter Token → 404
- [ ] Neue Publish-/Generate-URLs nutzen konfigurierte `baseUrl`
