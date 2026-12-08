# Bewerber-Portal

Eigenständige Next.js-Webapp für Bewerberprofile, Token-Bewerbungsmappe, Kurzinfos mit QR und Scan-/Verweildauer-Analytics. **Unabhängig von QR Control.**

## Stack

- Next.js 15 (App Router) + TypeScript + Tailwind
- Prisma + SQLite
- TipTap, pdf-lib, qrcode

## Start

```bash
cp .env.example .env
npm install
npx prisma migrate dev --name init
npm run dev
```

Öffnen: [http://localhost:3000](http://localhost:3000)

## Flow

1. Registrieren → Verify-Link (Dev zeigt URL nach Register)
2. Profil / Karriere / Foto / Video
3. Mappe veröffentlichen (Token-URL einmalig)
4. Kurzinfo anlegen → Generieren (PDF + QR)
5. Analytics: Scans & Verweildauer

## Spec

Siehe `docs/superpowers/specs/2026-12-08-bewerber-portal-design.md`
