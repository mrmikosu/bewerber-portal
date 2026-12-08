# Mappenwerk

Eigenständige Next.js-Webapp für **digitale Bewerbungsmappen**: Profil, token-geschützte öffentliche Mappe, druckbare Druckkarten mit individuellen QR-Codes und Scan-/Verweildauer-Analytics. **Unabhängig von QR Control.**

## Ziel in einem Satz

Bewerber bauen ein vollständiges Profil, veröffentlichen eine unveränderliche Snapshot-Mappe unter einer geheimen URL und verteilen gedruckte Druckkarten, deren QR-Codes messbar zur Mappe führen.

## Vollständige Dokumentation

→ **[`docs/UEBERSICHT.md`](docs/UEBERSICHT.md)** — Produktziel, Flow, Datenmodell, Dateikarte aller wichtigen Dateien  
→ **[`docs/DEPLOY.md`](docs/DEPLOY.md)** — Soft-Launch auf einem VPS (SQLite + `uploads/`)

Weitere Specs:

- [`docs/superpowers/specs/2026-12-08-bewerber-portal-design.md`](docs/superpowers/specs/2026-12-08-bewerber-portal-design.md) — Ursprungs-Design
- [`docs/superpowers/specs/2026-12-08-mappe-publish-settings-design.md`](docs/superpowers/specs/2026-12-08-mappe-publish-settings-design.md) — Publish & Templates
- [`docs/superpowers/specs/2026-12-08-qr-style-design.md`](docs/superpowers/specs/2026-12-08-qr-style-design.md) — QR-Gestaltung
- [`docs/superpowers/specs/2026-12-08-career-priority-design.md`](docs/superpowers/specs/2026-12-08-career-priority-design.md) — Karriere-Priorisierung

## Stack

- Next.js 15 (App Router) + TypeScript + Tailwind 4
- Prisma + SQLite
- pdf-lib, qrcode / qr-code-styling

## Start

```bash
cp .env.example .env
npm install
npx prisma migrate dev --name init
npm run dev
```

Öffnen: [http://localhost:3000](http://localhost:3000)

> Soft-Launch: öffentliche Login/Registrierung sind geschlossen (`AUTH_PUBLIC_ENABLED = false` in `src/lib/auth-access.ts`). Bestehende Sessions bleiben gültig. Zum lokalen Testen Flag temporär auf `true` setzen oder Seed-Script nutzen.

## Flow

1. Profil / Karriere / Foto / Video / PDFs
2. Mappe gestalten & veröffentlichen → `/m/[token]`
3. Druckkarten-Serie (1–25) mit QR generieren
4. Analytics: Scans & Verweildauer

## Wichtige Ordner

| Pfad | Inhalt |
|------|--------|
| `src/app/` | Pages + API Routes |
| `src/lib/` | Domänenlogik (Mappe, PDF, QR, Auth) |
| `src/components/` | UI-Bausteine |
| `prisma/` | Schema & DB |
| `docs/` | Übersicht + Specs |
| `uploads/` | Medien & Snapshots (lokal) |
