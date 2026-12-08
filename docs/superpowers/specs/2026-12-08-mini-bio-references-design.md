# Mini-Bio, Abschluss auf Druckkarten & Referenzen

Datum: 2026-12-08  
Status: Entwurf zur Freigabe  
Scope: Profilfelder + Druckkarten-Steckbrief + Mappe-Sektion Referenzen  
Nicht in diesem Spec: CRT-/Röhrenfernseher-Video (zurückgestellt)

## Ziele

1. Eigenes Profilfeld **„Was macht mich aus“** (Mini-Bio) nur für Druckkarten.
2. Auf Druckkarten nach dem Namen den **höchsten Abschluss** anzeigen, dann die Headline.
3. Im Profil **Referenzen** mit Name, Rolle/Firma, URL und Logo-Upload; nur in der öffentlichen Mappe.

## Entscheidungen

| Thema | Wahl |
| --- | --- |
| Mini-Bio vs. Kurzbio | Eigenes Feld `miniBio`; Kurzbio bleibt für die Mappe |
| Mini-Bio Sichtbarkeit | Nur Druckkarten (Visitenkarte kurz, A6/A5 länger) |
| Abschluss-Zeile | Name → höchster Abschluss → Headline |
| Referenzen | Strukturiert: Name, Rolle/Firma, URL, Logo |
| Referenzen auf Druckkarten | Nein – nur Mappe |
| CRT-Video | Zurückgestellt (separates Spec später) |

## 1. Mini-Bio

### Daten

- Neues optionalen Feld `Profile.miniBio` (`String?`).
- Migration + Prisma Client.

### UI (`/app/profil`)

- Textarea direkt unter oder neben „Kurzbio“.
- Label: **Was macht mich aus**
- Hint: Nur für Druckkarten, 1–3 Sätze. Die Kurzbio bleibt für die Bewerbungsmappe.
- Speichern über bestehende Profil-API (`PATCH`/`POST` um `miniBio` erweitern).

### Druckkarten-Steckbrief

In `profileKurzinfoContent` / `steckbriefFromProfile`:

| Format | Bio-Quelle | Max. Länge (ca.) |
| --- | --- | --- |
| Visitenkarte | `miniBio` (neu: Bio erlaubt) | ~90 Zeichen |
| A6 | `miniBio` | ~180 Zeichen |
| A5 | `miniBio` | ~260 Zeichen |

Fallback, wenn `miniBio` leer: bisherige gekürzte `shortBio` (Visitenkarte weiterhin ohne Fallback-Bio, wenn auch `shortBio` zu lang/leer – Visitenkarte zeigt Bio nur wenn `miniBio` gesetzt oder Fallback bewusst gekürzt auf ~90).

Klarstellung Fallback:

- Primär: `miniBio` (getrimmt, truncate).
- Wenn leer: truncate(`shortBio`) mit denselben Limits (auch Visitenkarte ~90), damit bestehende Profile nicht „leer“ wirken.

PDF: Visitenkarte zeichnet Mini-Bio vor den Facts (wie Quote heute), A6/A5 unverändert über `extras.bio`.

## 2. Abschluss nach dem Namen

### Quelle

- Career-Eintrag mit `isHighestDegree === true`.
- Anzeigetext: bevorzugt `position` (Abschlussbezeichnung), optional ` · employer` wenn sinnvoll und kurz; sonst nur `position`.
- Fehlt der Eintrag: Zeile entfällt.

### Steckbrief / PDF

- `KurzinfoSteckbrief` erhält `degree?: string`.
- Layout-Reihenfolge auf der Karte:
  1. `title` = Name
  2. `degree` = Abschlusszeile (falls gesetzt)
  3. `subtitle` = Headline (wie heute; Fallback Job-Zeile nur wenn Headline leer)
- Facts behalten den Abschluss **nicht** doppelt, wenn er bereits als `degree`-Zeile gezeigt wird (Fact „Abschluss · …“ aus `pickFacts` weglassen, sobald `degree` gesetzt ist).

## 3. Referenzen

### Datenmodell

Neues Prisma-Modell `Reference`:

| Feld | Typ | Notes |
| --- | --- | --- |
| id | cuid | PK |
| profileId | FK | Cascade delete |
| name | String | Pflicht |
| role | String? | Rolle / Firma / Kontext |
| url | String? | Externe Empfehlungs-/Profil-URL |
| logoPath | String? | Relativer Pfad unter `uploads/<profileId>/` |
| sortOrder | Int | Default 0 |
| createdAt | DateTime | |

Max. Anzahl: 10 Referenzen pro Profil.

### Logo-Upload

- Endpoint analog Foto: z. B. `POST /api/media/reference-logo` mit `referenceId` oder Upload beim Anlegen.
- Erlaubt: JPEG/PNG/WebP, max. ~2 MB, Speicherung in `uploads/<profileId>/ref-<id>.*`.
- Pfadauflösung nur über `resolveProfileOwnedPath`.
- Beim Löschen der Referenz: Logo-Datei entfernen.

### API / UI

- CRUD unter `/api/references` (Liste, Create, Update, Delete) oder eingebettet in Profil-API – bevorzugt eigene Routen wie Career.
- Profil-UI: Abschnitt **Referenzen** (unter Kontakt/Netzwerk): Liste, Felder Name / Rolle·Firma / URL, Logo-Upload + Vorschau, Hoch/Runter oder sortOrder, Löschen.

### Öffentliche Mappe

- Neue Section-ID `references` in `SECTION_IDS` / Default-Sections (enabled: true, Reihenfolge nach `career` oder vor `documents`).
- Legacy-Upgrade in `parsePublishSections`: fehlende `references`-ID einfügen (wie bei `skills`).
- Snapshot enthält `references: { name, role, url, logoHref? }[]`.
- Logos wie Foto/Video: beim Publish in Snapshot-Medien kopieren bzw. über token-scoped Route ausliefern (gleiche Sicherheitslinie wie Profilfoto).
- Renderer in allen 7 Vorlagen: Sektion mit Überschrift „Referenzen“, Karten/Zeilen mit optionalem Logo, Name, Rolle, Link „Empfehlung öffnen“ wenn URL gesetzt und `safeHref` ok.
- Druck (`@media print`): Logos ok; externe Links wie bestehende Network-Links behandeln.

### Druckkarten

- Keine Referenz-Inhalte auf den Karten.

## 4. Nicht-Ziele

- CRT-/Röhrenfernseher-Overlay (separat).
- Referenzen auf Druckkarten.
- Änderung der Kurzbio-Semantik für die Mappe.
- Manuelle Abschluss-Texteingabe außerhalb Career (`isHighestDegree`).

## 5. Testplan

- [ ] `miniBio` speichern/laden im Profil
- [ ] Druckkarten-Vorschau: Visitenkarte / A6 / A5 mit Mini-Bio; Fallback ohne `miniBio`
- [ ] Name → Abschluss → Headline, wenn `isHighestDegree` gesetzt; ohne Abschluss keine leere Zeile
- [ ] Abschluss erscheint nicht doppelt in den Fact-Bullets
- [ ] Referenz anlegen mit URL + Logo; in Mappe-Vorschau und nach Publish sichtbar
- [ ] Section an/aus und Reihenfolge in Veröffentlichungseinstellungen
- [ ] Referenz löschen entfernt Logo; ungültige/fremde Logo-Pfade werden abgelehnt
- [ ] Typecheck / Lint / Smoke Publish

## 6. Offene Punkte (keine Blocker)

- Exakte Default-Position von `references` in der Section-Liste (Vorschlag: nach `career`, vor `video`).
- Ob Publish die Logos physisch in den Snapshot-Ordner kopiert (wie PDF-Docs) oder live aus Profile-Upload streamt – Vorschlag: **kopieren** wie Dokumente, damit revoked/alte Tokens stabil bleiben.
