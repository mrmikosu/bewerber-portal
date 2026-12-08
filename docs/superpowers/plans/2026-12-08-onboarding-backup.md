# Onboarding + Profil-Backup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a re-activatable 5-step onboarding wizard and ZIP profile backup export/import (replace with preview + confirm).

**Architecture:** Store `User.onboardingCompletedAt` in Prisma; mount `OnboardingWizard` in the app layout; Settings toggles completion via `/api/settings/onboarding`. Backup packs profile/careers/references/documents + media into a versioned ZIP with `fflate`; import validates then optionally replaces in a transaction.

**Tech Stack:** Next.js 15 App Router, Prisma/SQLite, `fflate`, existing `ui.tsx` Card/Button/ConfirmDialog patterns, session auth.

**Spec:** `docs/superpowers/specs/2026-12-08-onboarding-backup-design.md`

## Global Constraints

- Backup scope A only — no publications, short cards, QR tokens, analytics, login secrets.
- Restore = full replace after preview + `confirm=true`.
- ZIP format `bewerber-portal-profile-backup` version `1`.
- Max import size ~120 MB → 413.
- Reject zip-slip (`..`, absolute paths outside `media/` / root json).
- Media on disk lives under `uploads/<profileId>/` (absolute paths in DB today).
- German UI copy; snake_case JSON API fields where existing settings APIs use them.
- YAGNI: no merge restore, no auto re-publish.

## File map

| File | Responsibility |
|------|----------------|
| `prisma/schema.prisma` + migration | `User.onboardingCompletedAt` |
| `src/app/api/settings/onboarding/route.ts` | GET/POST completion flag |
| `src/components/OnboardingWizard.tsx` | Modal wizard client component |
| `src/components/AppShell.tsx` (or layout client) | Mount wizard under `/app` |
| `src/lib/backup.ts` | Build/parse ZIP, validate, apply restore |
| `src/app/api/backup/export/route.ts` | GET ZIP download |
| `src/app/api/backup/import/route.ts` | POST preview or confirm import |
| `src/app/app/settings/page.tsx` | Onboarding + Backup cards; help note |
| `package.json` | Add `fflate` |
| `scripts/test-backup-zip-paths.mjs` | Assert zip path sanitizer |

---

### Task 1: Schema + onboarding API

**Files:**
- Modify: `prisma/schema.prisma`
- Create: migration via `npx prisma migrate dev --name onboarding_completed`
- Create: `src/app/api/settings/onboarding/route.ts`

**Interfaces:**
- Produces: `User.onboardingCompletedAt: DateTime?`
- Produces: `GET /api/settings/onboarding` → `{ completed: boolean }`
- Produces: `POST /api/settings/onboarding` body `{ completed: boolean }` → `{ completed: boolean }`

- [ ] **Step 1: Add field to schema**

```prisma
model User {
  // ...existing fields...
  onboardingCompletedAt DateTime?
}
```

- [ ] **Step 2: Run migration**

```bash
npx prisma migrate dev --name onboarding_completed
```

Expected: migration applied, client generated.

- [ ] **Step 3: Implement onboarding route**

```ts
// src/app/api/settings/onboarding/route.ts
import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/db";

export async function GET() {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = await prisma.user.findUnique({
    where: { id: s.userId },
    select: { onboardingCompletedAt: true },
  });
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ completed: !!user.onboardingCompletedAt });
}

export async function POST(req: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body || typeof body.completed !== "boolean") {
    return NextResponse.json({ error: "completed (boolean) erforderlich" }, { status: 400 });
  }
  const user = await prisma.user.update({
    where: { id: s.userId },
    data: { onboardingCompletedAt: body.completed ? new Date() : null },
    select: { onboardingCompletedAt: true },
  });
  return NextResponse.json({ completed: !!user.onboardingCompletedAt });
}
```

- [ ] **Step 4: Smoke-check**

```bash
npx tsc --noEmit
```

Expected: exit 0.

- [ ] **Step 5: Commit**

```bash
git add prisma src/app/api/settings/onboarding
git commit -m "feat: store onboarding completion and expose settings API"
```

---

### Task 2: OnboardingWizard + layout mount + Settings card

**Files:**
- Create: `src/components/OnboardingWizard.tsx`
- Modify: `src/app/app/layout.tsx` (client child wrapper)
- Create: `src/components/AppClientChrome.tsx` (client: wizard only)
- Modify: `src/app/app/settings/page.tsx`

**Interfaces:**
- Consumes: `GET/POST /api/settings/onboarding`
- Produces: wizard visible when `completed === false`; Settings can force `completed: false`

- [ ] **Step 1: Create wizard component** with 5 steps (Willkommen, Profil `/app/profil`, Mappe `/app/mappe/veroeffentlichen`, Druckkarten `/app/kurzinfos`, Analytics `/app/analytics`). Skip/Finish → `POST { completed: true }`.

- [ ] **Step 2: Mount via client chrome in app layout** after `AppNav`.

- [ ] **Step 3: Settings card „Onboarding“** — status text + „Onboarding erneut zeigen“; on success set local/open state or reload so wizard appears.

- [ ] **Step 4: Bedienungsanleitung** — one sentence: Onboarding unter Einstellungen erneut starten.

- [ ] **Step 5: `tsc` + commit**

```bash
git commit -m "feat: add onboarding wizard and settings re-enable"
```

---

### Task 3: Backup library + path sanitizer test

**Files:**
- Create: `src/lib/backup.ts`
- Create: `scripts/test-backup-zip-paths.mjs`
- Modify: `package.json` / lockfile — add `fflate`

**Interfaces:**
- Produces:
  - `BACKUP_FORMAT = "bewerber-portal-profile-backup"`
  - `BACKUP_VERSION = 1`
  - `MAX_BACKUP_BYTES = 120 * 1024 * 1024`
  - `safeZipPath(name: string): string | null`
  - `exportProfileBackup(profileId: string): Promise<{ zip: Uint8Array; filename: string }>`
  - `previewOrImportBackup(opts: { profileId: string; zipBytes: Uint8Array; confirm: boolean }): Promise<BackupPreview | { ok: true; preview: BackupPreview }>`

- [ ] **Step 1: Install fflate**

```bash
npm install fflate
```

- [ ] **Step 2: Write path test script** asserting `../x`, `/etc/passwd`, `media/../../x` rejected; `media/photo.jpg`, `profile.json` accepted.

- [ ] **Step 3: Implement `src/lib/backup.ts`** — export builds manifest + profile.json + media; import validates, preview-only or replace careers/refs/docs/media/profile scalars; use `resolveProfileOwnedPath` / write under `uploads/<profileId>/`.

- [ ] **Step 4: Run path script + tsc**

- [ ] **Step 5: Commit**

```bash
git commit -m "feat: add profile ZIP backup pack/unpack library"
```

---

### Task 4: Backup API routes

**Files:**
- Create: `src/app/api/backup/export/route.ts`
- Create: `src/app/api/backup/import/route.ts`

**Interfaces:**
- Consumes: `exportProfileBackup`, `previewOrImportBackup` from `@/lib/backup`
- Produces: `GET /api/backup/export` → zip attachment; `POST /api/backup/import` multipart `file` + `confirm` form field

- [ ] **Step 1: Export route** — session + requireProfile; return `application/zip` with `Content-Disposition`.

- [ ] **Step 2: Import route** — size check 413; parse FormData; `confirm` true/false; return preview JSON or `{ ok: true, ...preview }`.

- [ ] **Step 3: tsc + commit**

```bash
git commit -m "feat: add backup export and import API routes"
```

---

### Task 5: Settings Backup UI

**Files:**
- Modify: `src/app/app/settings/page.tsx`

- [ ] **Step 1: Card „Backup“** — download button (navigate/fetch blob), file input, preview panel, confirm/cancel, overwrite warning.

- [ ] **Step 2: Wire import flow** — first POST without confirm → show summary; confirm → POST with confirm=true; success notice that Mappe/Druckkarten ggf. neu erzeugen.

- [ ] **Step 3: Manual smoke + tsc + commit**

```bash
git commit -m "feat: settings UI for profile backup download and restore"
```

---

## Spec coverage check

| Spec item | Task |
|-----------|------|
| `onboardingCompletedAt` | 1 |
| Onboarding GET/POST | 1 |
| Wizard 5 steps + skip/finish | 2 |
| Settings re-enable | 2 |
| Help note | 2 |
| ZIP layout / manifest v1 | 3 |
| Export/import APIs + preview/confirm | 4 |
| Settings Backup card | 5 |
| Zip-slip / size limits | 3–4 |
| No publications in backup | 3 |
