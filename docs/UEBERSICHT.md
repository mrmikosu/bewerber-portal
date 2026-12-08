# Mappenwerk — Projektübersicht

Schnelleinstieg: **Was ist das?** · **Wozu?** · **Wie funktioniert es?** · **Welche Dateien zählen?**

---

## 1. Worum geht es?

**Mappenwerk** ist eine eigenständige Next.js-Webapp, mit der Bewerberinnen und Bewerber eine digitale **Bewerbungsmappe** aufbauen und gezielt teilen können.

Kernidee: Statt einer generischen Online-Bewerbung gibt es

1. ein gepflegtes **Profil** (Stammdaten, Kurzbio + Mini-Bio für Druckkarten, Referenzen mit Logo/URL, Karriere/Bildung, Foto, Video mit optionalem CRT-Look, PDF-Dokumente),
2. eine **token-geschützte öffentliche Mappe** (Snapshot, der sich nicht stillschweigend ändert),
3. **Druckkarten** zum Ausdrucken mit **individuellen QR-Codes**, die zur Mappe führen,
4. **Analytics** zu Scans und Verweildauer.

Die App ist **unabhängig von QR Control** (eigene Datenbank, eigener Deploy).

UI-Sprache: **Deutsch**.

---

## 2. Ziel des Projekts

| Ziel | Bedeutung |
|------|-----------|
| Professionelle digitale Mappe | Bewerber präsentieren Profil + Stationen + Medien + PDFs unter einer geheimen URL |
| Kontrolliertes Teilen | Öffentliche URLs sind unguessable Tokens (kein Extra-Passwort); Update behält den Link, bewusstes Rotieren widerruft den alten |
| Offline-Reichweite | Gedruckte Druckkarten (1–25 Exemplare) mit je eigenem QR + Verteilblatt |
| Messbarkeit | Welche Karte wurde gescannt? Wie lange blieb jemand auf der Mappe? |
| Gestaltungsfreiheit | Mappe-Templates, Druckkarten-Vorlagen, QR-Style (Farben/Formen/Logo) |

### Bewusst nicht im Scope (v1)

- Anbindung an QR Control
- Mehrere parallele Mappen pro User
- Admin-RBAC / Multi-Tenant
- Pixel-Heatmaps
- Volle QRCode-Monkey-Vorlagen-Galerie
- SMTP / offene Multi-User-Registrierung (Soft-Launch)

---

## 3. Produkt-Flow (End-to-End)

```text
Registrieren / Login  →  Profil + Karriere + Medien + PDFs
        ↓
Mappe-Einstellungen (Template, Sektionen, Vorschau)
        ↓
Veröffentlichen  →  /m/[token]  (Snapshot + kopierte PDFs)
        ↓
Druckkarten-Serie anlegen  →  Generieren (PDF + N QR-Codes)
        ↓
Karten verteilen  →  Empfänger/Notizen pflegen
        ↓
Analytics: Scans + Verweildauer
```

**Scan-Pfad:** Gedruckter QR → `/q/[token]` → Redirect auf Mappe mit `?qr=` → ScanEvent + spätere PageSession (Dwell).

> **Soft-Launch:** Öffentliche Login/Registrierung sind **geschlossen** (`AUTH_PUBLIC_ENABLED = false` in `src/lib/auth-access.ts`). Bestehende Sessions bleiben gültig; zum lokalen Testen Flag temporär öffnen oder Seed-Script nutzen.

---

## 4. Tech-Stack

| Schicht | Technologie |
|---------|-------------|
| Framework | Next.js 15 (App Router) + React 19 + TypeScript |
| Styling | Tailwind CSS 4 |
| Daten | Prisma + SQLite (`DATABASE_URL`) |
| Auth | bcryptjs + jose Session-Cookies |
| PDF | pdf-lib |
| QR | qrcode + `@liquid-js/qr-code-styling` |
| Bilder | sharp |

Umgebung: siehe `.env.example` (`DATABASE_URL`, `SESSION_SECRET`, `APP_URL`).

---

## 5. Oberflächen (Routes)

### Öffentlich / Auth

| Route | Zweck |
|-------|--------|
| `/` | Landing |
| `/register`, `/login`, `/verify` | Account (Soft-Launch: öffentlich geschlossen) |
| `/impressum`, `/datenschutz` | Rechtliches |
| `/m/[token]` | Öffentliche Mappe (HTML aus Snapshot, geheimer Link) |
| `/m/[token]/photo` · `/video` · `/doc/[docId]` · `/vcard` · `/ref/[id]` | Medien/PDFs/vCard/Referenz-Logos der Publication |
| `/q/[token]` | QR-Landing → Mappe + Scan-Tracking |

### App (eingeloggt)

| Route | Zweck |
|-------|--------|
| `/app` | Übersicht, Live-URL, Checkliste |
| `/app/profil` | Stammdaten, Mini-Bio, Referenzen, Karriere, Foto & Video |
| `/app/mappe` | Publish-Status, Live-URL |
| `/app/mappe/veroeffentlichen` | Template, Sektionen, CRT, PDFs, Preview, Publish / Token rotieren |
| `/app/kurzinfos` | Druckkarten-Serien, QR-Style, PDF erzeugen |
| `/app/qr` | Empfänger/Notizen pro QR-Exemplar |
| `/app/analytics` | Scans & Verweildauer |
| `/app/settings` | Konto (Name/E-Mail/Passwort), überall abmelden; Admin: `AppSettings.baseUrl`, Links kürzen |

---

## 6. Domänenmodell (Kurz)

Aus `prisma/schema.prisma`:

| Modell | Rolle |
|--------|--------|
| `User` | Account, Passwort-Hash, Verify-Status; `isAdmin`, `sessionVersion` (Logout überall) |
| `AppSettings` | Singleton (`id=default`): globale `baseUrl` für Public-Links |
| `EmailVerificationToken` | E-Mail-Bestätigung |
| `Profile` | Stammdaten, Kurzbio/`miniBio`, Socials, Foto/Video-Pfade, `qrStyleJson`, Publish-Template/Sektionen |
| `Reference` | Referenzen (Name, Rolle, URL, Logo) für die öffentliche Mappe |
| `CareerEntry` | Stationen: `job` \| `education` \| `project`; `featured`, `isHighestDegree` |
| `PortfolioDocument` | PDF-Uploads vor Publish (max. 10 × 10 MB) |
| `PortfolioPublication` | Veröffentlichtes Snapshot (`snapshotJson`), Token-Hash, Status published/revoked |
| `ShortCard` | Kurzinfo-Serie (Inhalt, Template, Menge, optional Style-Override, PDF-Pfad) |
| `QrCode` | Ein Exemplar einer Serie; eigener Token; Empfänger/Notiz |
| `ScanEvent` | QR-Scan |
| `PageSession` | Verweildauer auf der Mappe |

**Publish-Regel:** Snapshot ist unveränderlich. PDFs werden in den Publication-Ordner **kopiert**, damit spätere Uploads die Live-URL nicht still ändern.

---

## 7. Wichtige Features im Detail

### 7.1 Mappe

- Templates (intern): `classic`→Editorial, `modern`→Studio, `dark`→Signal, `folio`, `stage`, `nord`, `mono`  
  Implementierung: `src/lib/mappe.ts`
- Sektionen (Toggle + Reihenfolge): `header`, `photo`, `bio`, `skills`, `career`, `references`, `video`, `documents`, `contact`
- CRT-Video optional (`publishVideoCrt`)
- Preview ohne Token/Dwell: `POST /api/mappe/preview`
- Publish aktualisiert den bestehenden Token (QR bleiben gültig); `rotate_token: true` widerruft den alten Link
- Zugang nur über geheimen Link — kein zusätzliches Mappe-Passwort

### 7.2 Druckkarten (`/app/kurzinfos`)

- Druckvorlagen: 5× SW + 5× Farbe (`src/lib/kurzinfo-templates.ts`)
- Serie: 1–25 Exemplare, jeweils eigener QR; PDF = N Karten + Verteilblatt
- Inhalt profilbasiert (`src/lib/kurzinfo-content.ts`), Layout/PDF in `src/lib/pdf.ts`

### 7.3 QR-Style

- Monkey-ähnlich: Farben (inkl. Verlauf), Modul-/Augenformen, Logo (keins / Profilfoto / Upload)
- Profil-Default: `Profile.qrStyleJson` · Override pro Serie: `ShortCard.qrStyleJson`
- Rendering: `src/lib/qr-style.ts`, `src/lib/qr-render.ts`, UI: `src/components/QrStyleEditor.tsx`

### 7.4 Analytics

- Scans über `/q/[token]`
- Dwell über eingebettetes Script in der Mappe → `POST /api/dwell`
- UI: `/app/analytics` · API: `/api/analytics`

### 7.5 Kurze Links & Einstellungen

- Public-Tokens: `newToken()` = 16 Bytes → **Base64url (~22 Zeichen)** (`src/lib/crypto.ts`); Pfade bleiben `/m/…` und `/q/…`
- Absolute URLs: `resolvePublicOrigin` — Priorität `AppSettings.baseUrl` → `APP_URL` → Request-Origin → localhost
- `/app/settings`: Account für alle; Basis-URL + einmalige Migration nur Admin (`User.isAdmin`)
- Admin-Migration: `POST /api/settings/migrate-short-tokens` kürzt aktive Mappe-Tokens; alte lange `/m/`-Links 404; Druckkarten-PDFs nicht auto-neu (Serien neu erzeugen)
- „Überall abmelden“: `sessionVersion++` invalidiert alle JWTs

---

## 8. Dateikarte — was man zuerst lesen sollte

### Einstieg & Specs

| Datei | Warum wichtig |
|-------|----------------|
| `README.md` | Startbefehle, Kurzflow |
| `docs/DEPLOY.md` | Soft-Launch auf VPS |
| `docs/UEBERSICHT.md` | Diese Gesamtsicht |
| `docs/superpowers/specs/2026-12-08-bewerber-portal-design.md` | Ursprungs-Design / Goal |
| `docs/superpowers/specs/2026-12-08-mappe-publish-settings-design.md` | Publish, Templates, PDF-Limits |
| `docs/superpowers/specs/2026-12-08-qr-style-design.md` | QR-Gestaltung |
| `docs/superpowers/specs/2026-12-08-career-priority-design.md` | Karriere-Typen & Priorisierung |
| `docs/superpowers/plans/2026-12-08-bewerber-portal.md` | Implementierungsplan (Tasks) |

### Daten & Config

| Datei | Warum wichtig |
|-------|----------------|
| `prisma/schema.prisma` | Gesamtes Datenmodell |
| `.env.example` | Erforderliche Env-Vars |
| `package.json` | Scripts & Dependencies |
| `next.config.ts` | Next-Config |

### Kern-Libraries (`src/lib/`)

| Datei | Verantwortung |
|-------|----------------|
| `db.ts` | Prisma-Client |
| `session.ts` | Session lesen/schreiben |
| `crypto.ts` | `newToken()` (Base64url ~22), `hashToken` |
| `app-config.ts` | `AppSettings.baseUrl`, `resolvePublicOrigin`, Legacy-JSON-Import |
| `migrate-short-tokens.ts` | Admin: aktive Mappe-Tokens kürzen |
| `auth-access.ts` | Login/Register an/aus |
| `profile.ts` | Profil-Hilfen |
| `career.ts` | Karriere-Validierung/Sortierung |
| `mappe.ts` | Snapshot, Templates, HTML-Renderer |
| `pdf.ts` | Kurzinfo-PDF + Verteilblatt |
| `kurzinfo-content.ts` | Inhalte für Karten |
| `kurzinfo-templates.ts` | Druckvorlagen-Katalog |
| `qr-style.ts` | Style-Schema & Defaults |
| `qr-render.ts` | SVG/PNG-Rendering |

### UI-Seiten (`src/app/`)

| Datei | Verantwortung |
|-------|----------------|
| `app/page.tsx` | Übersicht / Dashboard |
| `app/profil/page.tsx` | Profil, Referenzen, Karriere, Foto/Video |
| `app/mappe/page.tsx` | Mappe-Übersicht |
| `app/mappe/veroeffentlichen/page.tsx` | Publish-Settings + Preview |
| `app/kurzinfos/page.tsx` | Druckkarten-Serien |
| `app/qr/page.tsx` | QR-Empfängerverwaltung |
| `app/settings/page.tsx` | Konto, Passwort, Logout-all; Admin: Basis-URL + Links kürzen |
| `app/analytics/page.tsx` | Kennzahlen |
| `impressum/page.tsx` · `datenschutz/page.tsx` | Rechtliches |
| `m/[token]/route.ts` | Öffentliche Mappe |
| `q/[token]/route.ts` | QR-Redirect + Scan |

### Wichtige APIs (`src/app/api/`)

| Pfad | Zweck |
|------|--------|
| `auth/*` | Register, Login, Logout, Verify, Me |
| `profile` | Profil laden/speichern |
| `career`, `career/[id]` | Stationen CRUD |
| `media/photo`, `media/video`, `media/qr-logo` | Uploads |
| `mappe`, `mappe/settings`, `mappe/preview`, `mappe/documents*` | Publish-Pipeline |
| `kurzinfos*`, `kurzinfos/[id]/generate` | Serien + PDF/QR |
| `qr*`, `qr/style/preview` | QR-Codes & Style-Preview |
| `analytics`, `dwell` | Messungen |
| `settings/app`, `settings/account`, `settings/password`, `settings/logout-all`, `settings/migrate-short-tokens` | Einstellungen / Admin-Migration |

### Components

| Datei | Zweck |
|-------|--------|
| `components/AppNav.tsx` | App-Navigation |
| `components/QrStyleEditor.tsx` | Live-QR-Editor |
| `components/ui.tsx` | Gemeinsame UI-Bausteine |
| `components/ThemeToggle.tsx` | Hell/Dunkel |
| `components/SiteFooter.tsx` | Footer (Credit + Impressum/Datenschutz) |
| `lib/legal.ts` | Impressum-/Kontakt-Platzhalter |
| `lib/app-config.ts` | `AppSettings` / `resolvePublicOrigin` (DB; Legacy-JSON einmalig) |

### Hilfs-Scripts

| Datei | Zweck |
|-------|--------|
| `scripts/seed-michael.mjs` | Demo-/Seed-Profil |
| `scripts/migrate-career-kinds.mjs` | Einmalige Karriere-Migration |

### Laufzeit-Daten (nicht committen)

| Pfad | Inhalt |
|------|--------|
| `prisma/*.db` | SQLite-Datenbank |
| `uploads/` | Hochgeladene Medien & Publication-Snapshots |

---

## 9. Lokal starten

```bash
cp .env.example .env
npm install
npx prisma migrate dev --name init
npm run dev
```

Öffnen: [http://localhost:3000](http://localhost:3000)

Hinweis: Wenn Login geschlossen ist, Seed-User nutzen oder `AUTH_PUBLIC_ENABLED` in `src/lib/auth-access.ts` temporär auf `true` setzen.

---

## 10. Architektur auf einen Blick

```text
┌─────────────┐     Session      ┌──────────────────┐
│  /app/* UI  │ ←──────────────→ │  API Routes      │
└─────────────┘                  │  (Prisma/SQLite) │
                                 └────────┬─────────┘
                                          │ publish snapshot
                                          ▼
                                 ┌──────────────────┐
                                 │  /m/[token] HTML │
                                 │  + media/docs    │
                                 └────────▲─────────┘
                                          │ redirect + dwell
┌─────────────┐     scan         ┌────────┴─────────┐
│ Print + QR  │ ── /q/[token] ─→ │ Analytics Events │
└─────────────┘                  └──────────────────┘
```

---

## 11. Weiterlesen

1. Specs unter `docs/superpowers/specs/`
2. Schema: `prisma/schema.prisma`
3. Mappe-Renderer: `src/lib/mappe.ts`
4. Kurzinfo-PDF: `src/lib/pdf.ts`
