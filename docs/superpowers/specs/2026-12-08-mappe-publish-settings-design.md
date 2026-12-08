# Mappe Veröffentlichungs-Settings — Design

## Goal

After assembling a Bewerbungsmappe (profile, career, media, PDFs), applicants choose a visual template and section layout, preview the public page, then publish a token-gated snapshot URL.

## Decisions

- Settings page + server-side HTML template renderers (extend existing `/m/[token]` snapshot model)
- Templates: `classic`, `modern`, `dark`
- Sections (toggle + order): `header`, `photo`, `bio`, `contact`, `career`, `video`, `documents`
- PDFs only: max 10 files, 10 MB each; copied into publication snapshot on publish
- Flow: `/app/mappe` overview → `/app/mappe/veroeffentlichen` → publish → `/m/[token]`
- Re-publish still issues a new token and revokes the previous publication

## Surfaces

- `/app/mappe` — status, live URL if published, link to settings
- `/app/mappe/veroeffentlichen` — template cards, section list, PDF manager, iframe preview, publish
- Public: `/m/[token]`, `/m/[token]/photo`, `/m/[token]/video`, `/m/[token]/doc/[docId]`

## Data

- `Profile.publishTemplate` (default `dark`)
- `Profile.publishSectionsJson` (ordered `{ id, enabled }[]`)
- `PortfolioDocument` — title, filePath, mimeType, sizeBytes, sortOrder

## APIs

- `GET/PATCH /api/mappe/settings`
- `GET/POST /api/mappe/documents`, `PATCH/DELETE /api/mappe/documents/[id]`
- `POST /api/mappe/preview` — auth HTML, no dwell
- `POST /api/mappe` — publish with template/sections/docs in snapshot

## Out of scope

Stable tokens on re-publish, non-PDF uploads, custom CSS, drag-and-drop library, React public mappe
