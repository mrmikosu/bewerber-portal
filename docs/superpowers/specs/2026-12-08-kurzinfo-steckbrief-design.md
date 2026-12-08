# Kurzinfo Steckbrief-Inhalt & Layout

**Date:** 2026-12-08  
**Status:** Approved (user: Variante A+C + QR nur in Kurzinfos)

## Goal

Printed Kurzinfo cards must sell the applicant in seconds: important CV facts, a short bio (where space allows), claim quote when set, and a clearer layout per print size. QR styling belongs only in the Kurzinfo flow, not on the profile page.

## Content rules (automatic)

From profile + career entries:

1. **Name** = `firstName lastName`
2. **Headline** = `headline` (fallback: current/latest job position)
3. **Leitspruch** = `claimQuote` when non-empty
4. **Kurzbio** = shortened `shortBio` (format-dependent length)
5. **Facts** (deduped, max ~4 lines):
   - Current job if `isCurrent`, else most recent job by `startDate`
   - Highest degree (`isHighestDegree`), else most recent education
   - Up to 3 `featured` stations (jobs/projects/education), skipping already used ones
6. **Kontakt** = city · email · phone (non-empty parts)
7. Optional: up to ~4 skill chips on A6/A5 if space remains

## Layout by format

| Format | Include |
|--------|---------|
| **Visitenkarte** | Name, headline, optional 1-line quote if very short, 2–3 fact lines, contact, QR. **No bio.** |
| **A6** | Name, headline, quote, short bio (~220 chars), facts, contact, QR |
| **A5** | Same as A6 with longer bio (~320 chars), slightly more fact room |

PDF zones (all templates): title block → optional quote → bio → fact list → contact footer + QR (+ copy code).

## QR design placement

- **Remove** QR-Design editor and logo upload controls from `/app/profil`.
- **Keep** full `QrStyleEditor` on `/app/kurzinfos` (always visible for the series; no “Profil-Standard überschreiben” toggle).
- Style is stored on the Kurzinfo series (`ShortCard.qrStyleJson`). Last used style may still update `Profile.qrStyleJson` silently as a default seed for the next series — without profile UI.

## Out of scope

- Manual fact pickers / TipTap editor on Kurzinfos
- Changing Mappe public templates
- New Prisma models
