# Bewerber-Portal — Design

## Goal

Standalone Next.js webapp for applicants: register/login, profile (CV/career/photo/video), one token-gated public mappe, printable Kurzinfos with QR codes pointing to the mappe, and scan/dwell analytics.

## Decisions

- Independent of QR Control (own DB and deploy)
- Next.js App Router monolith + Prisma + SQLite (dev)
- One mappe per user; unguessable token URL only
- German UI

## Surfaces

- `/register`, `/login`, `/verify`
- Authenticated: `/app/profil` (inkl. Video), `/app/mappe`, `/app/kurzinfos`, `/app/analytics`
- Public: `/m/[token]`, `/q/[token]` (redirect to mappe with `?qr=`)

## Data (Prisma)

User, EmailVerificationToken, Profile, CareerEntry, MediaAsset, PortfolioPublication, ShortCard, QrCode, PageSession, ScanEvent

## Out of scope

QR Control integration, multi-mappe, admin RBAC, pixel heatmaps
