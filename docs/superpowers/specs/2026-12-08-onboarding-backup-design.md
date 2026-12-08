# Onboarding + Profil-Backup

Datum: 2026-12-08  
Status: approved design

## Goal

1. Guided first-run onboarding (step dialog) that can be re-enabled from Settings.
2. Complete profile backup download and restore (replace with preview + confirm).

## Decisions (locked)

| Topic | Choice |
|---|---|
| Backup scope | **A** — profile content only (no publications, short cards, QR tokens, analytics, login) |
| Onboarding UX | **A** — guided modal wizard, skippable; Settings can re-activate |
| Restore behavior | **C** — full replace after summary preview + explicit confirm |
| Architecture | Server flag + ZIP backup (`fflate` or equivalent) |

## Non-goals

- Migrating live Mappe tokens, Druckkarten series, or analytics into the backup
- Merge/partial restore
- Multi-user export or admin cross-account backup
- Changing public Mappe automatically after import (user re-publishes)

---

## Onboarding

### Data

- Add `User.onboardingCompletedAt DateTime?`
- `null` → show wizard
- Existing users: leave `null` so they see the tour once (acceptable soft-launch behavior)

### API

- `GET /api/settings/onboarding` → `{ completed: boolean }` (auth required)
- `POST /api/settings/onboarding` body `{ completed: true | false }`
  - `true` → set `onboardingCompletedAt = now()`
  - `false` → set `onboardingCompletedAt = null` (re-show)
  - Idempotent

Also expose `onboarding_completed` (or equivalent) on session/`/api/auth/me` if useful for the layout client without an extra round-trip — optional; dedicated GET is enough for v1.

### UI

- Component `OnboardingWizard` mounted from `src/app/app/layout.tsx` (client wrapper if needed)
- Overlay dialog, 5 steps:
  1. Willkommen
  2. Profil
  3. Mappe veröffentlichen
  4. Druckkarten & QR
  5. Analytics
- Each step: short copy + primary link into the relevant `/app/...` route
- Controls: Zurück · Weiter · Überspringen · (last) Fertig
- Skip and Finish both call `POST completed: true`
- Settings card **Onboarding**: show status; button „Onboarding erneut zeigen“ → `POST completed: false` and optionally open wizard immediately
- Bedienungsanleitung: one sentence pointing to the wizard / Settings button

### Behavior notes

- Only inside authenticated `/app/*`
- 401 without session
- Double-submit on Finish is idempotent

---

## Backup

### Scope (included)

- Profile fields: name, contact, bios, skills, claim, URLs, publish template/CRT/sections, `qrStyleJson`
- `CareerEntry` rows
- `Reference` rows + logo files when present
- Media: photo, video (+ mime), QR logo
- `PortfolioDocument` rows + PDF files

### Scope (excluded)

- `PortfolioPublication` / snapshots / tokens
- `ShortCard`, `QrCode`, scan/dwell/document events
- User email/password/`isAdmin`/session
- `AppSettings`

### ZIP layout

```
bewerber-backup-YYYY-MM-DD.zip
  manifest.json
  profile.json
  media/
    photo.<ext>
    video.<ext>
    qr-logo.<ext>
    references/<refId>.<ext>
    documents/<docId>.pdf
```

`manifest.json` (illustrative):

```json
{
  "format": "bewerber-portal-profile-backup",
  "version": 1,
  "exportedAt": "ISO-8601",
  "summary": {
    "careers": 0,
    "references": 0,
    "documents": 0,
    "hasPhoto": false,
    "hasVideo": false,
    "hasQrLogo": false
  },
  "warnings": []
}
```

`profile.json` holds serializable profile fields plus `careers[]`, `references[]` (with relative `logo` path or null), `documents[]` (with relative `file` path). Paths inside ZIP only — never absolute host paths.

Missing media on export: omit file, list path reason in `manifest.warnings`.

### API

- `GET /api/backup/export` → `application/zip` attachment (auth)
- `POST /api/backup/import`
  - multipart field `file` = ZIP
  - Query/body flag `confirm=false|true`
  - `confirm=false` (default): validate + return preview JSON, **no writes**
  - `confirm=true`: replace after same validation
  - Preview payload: counts + media flags + any warnings; reject if invalid

Size limit: reject above ~120 MB with 413.

### Restore semantics

1. Validate format/version/schema
2. Show preview in Settings UI
3. User confirms
4. In a DB transaction (and coordinated file writes):
   - Delete existing careers, references, documents for the profile
   - Remove old media/doc files under the user upload tree as replaced
   - Write new rows + files from ZIP
   - Update profile scalar fields and style/publish settings
5. Do **not** alter publications; user must re-publish Mappe / regenerate Druckkarten for public surfaces

### Settings UI

Card **Backup**:

- Button „Backup herunterladen“
- File input „Backup laden“
- After select: show preview summary → Bestätigen / Abbrechen
- Clear warning: restore overwrites profile data; Mappe/Druckkarten may need refresh

### Dependency

Add a small ZIP library (prefer `fflate`) for pack/unpack in Node route handlers.

---

## Security

- All endpoints session-authenticated; operate only on the current user’s profile
- No secrets (password hash, tokens) in export
- Import accepts only versioned backup format; ignore unexpected paths outside `media/`
- Sanitize zip slip (no `..` path traversal)

---

## Error handling

| Case | Response |
|---|---|
| No session | 401 |
| Export without profile | 404 |
| Invalid ZIP / wrong format / bad version | 400 + German message |
| Oversize upload | 413 |
| Import confirm with failed validation | 400, no write |
| Mid-import failure | DB rollback; best-effort cleanup of partial new files |

---

## Testing (manual)

- [ ] First login / `onboardingCompletedAt=null` shows wizard
- [ ] Finish and Skip persist completed; wizard gone
- [ ] Settings „erneut zeigen“ brings wizard back
- [ ] Export ZIP opens; contains manifest + profile.json
- [ ] Import preview without confirm leaves DB unchanged
- [ ] Confirm restore round-trips careers/refs/docs/media
- [ ] Corrupt ZIP rejected
- [ ] Path-traversal entry in ZIP rejected

## Implementation order

1. Prisma migration (`onboardingCompletedAt`)
2. Onboarding API + wizard + Settings card
3. Backup export/import lib + routes
4. Settings Backup card + Bedienungsanleitung note
5. Manual verification checklist above
