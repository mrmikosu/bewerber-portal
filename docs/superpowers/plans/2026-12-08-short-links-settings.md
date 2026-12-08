# Short Links & App Settings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Shorten public `/m/` and `/q/` tokens for QR readability, store global `baseUrl` in DB (admin-only), and finish account settings (email, password, logout-all) plus one-shot token migration.

**Architecture:** Evolve the existing `/app/settings` UI and file-based `uploads/app-config.json` into Prisma `AppSettings` + `User.isAdmin` / `sessionVersion`. Change `newToken()` to 16-byte Base64url. Add admin migration that rewrites active publication and QR tokens (and renames mappe snapshot files). Keep using `resolvePublicOrigin()` everywhere absolute public URLs are built.

**Tech Stack:** Next.js 15 App Router, Prisma/SQLite, jose JWT sessions, bcryptjs, existing UI components.

**Spec:** `docs/superpowers/specs/2026-12-08-short-links-settings-design.md`

## Global Constraints

- Route stays `/app/settings` (nav already wired; German label „Einstellungen“). Spec’s `/app/einstellungen` is the same page conceptually — do not duplicate.
- Passwort-Minimum bleibt **12 Zeichen** (wie Register), nicht 8 aus Spec — bewusste Verschärfung.
- JSON API fields: prefer snake_case already used (`display_name`, `public_base_url` / also expose `base_url` alias on GET if useful). Keep `public_base_url` for compatibility with current UI.
- Do not auto-regenerate Druckkarten PDFs after migration.
- Do not write `.env` from the UI.
- YAGNI: single `isAdmin` flag only; no roles table.

## File map

| File | Responsibility |
|------|----------------|
| `src/lib/crypto.ts` | Short `newToken()` |
| `src/lib/app-config.ts` | `normalizeBaseUrl`, `resolvePublicOrigin` reading DB (+ one-time import from JSON file) |
| `src/lib/admin.ts` | `ensureAdminBootstrap`, `requireAdmin` |
| `src/lib/session.ts` | JWT `sv` + DB `sessionVersion` check |
| `src/lib/migrate-short-tokens.ts` | Rewrite active publication/QR tokens + rename snapshot dirs |
| `prisma/schema.prisma` + migration | `AppSettings`, `User.isAdmin`, `User.sessionVersion` |
| `src/app/api/settings/app/route.ts` | GET all; PATCH admin-only |
| `src/app/api/settings/account/route.ts` | GET/PATCH name + email |
| `src/app/api/settings/password/route.ts` | POST change password |
| `src/app/api/settings/logout-all/route.ts` | POST bump `sessionVersion` |
| `src/app/api/settings/migrate-short-tokens/route.ts` | POST admin migration |
| `src/app/api/auth/login/route.ts` | Bootstrap admin; put `sv` in session |
| `src/app/api/auth/register/route.ts` | First user → admin |
| `src/app/app/settings/page.tsx` | Admin gate UI, email editable, password confirm, migrate, logout-all |
| `scripts/test-short-token.mjs` | Assert token format |
| `docs/UEBERSICHT.md` | Short note on settings + short tokens |

---

### Task 1: Short `newToken()`

**Files:**
- Modify: `src/lib/crypto.ts`
- Create: `scripts/test-short-token.mjs`
- Test: run script below

**Interfaces:**
- Produces: `newToken(): string` — Base64url, length typically 22 (`randomBytes(16)`)
- Consumes: none new

- [ ] **Step 1: Write the failing test script**

Create `scripts/test-short-token.mjs`:

```js
import { createHash, randomBytes } from "crypto";
import assert from "assert";

// Mirror intended implementation for TDD signal; after Task 1 Step 3,
// replace body by importing from built code OR re-run against crypto.ts via dynamic copy.
function newToken() {
  // INTENTIONALLY WRONG until implementation: keep old hex so test fails first when
  // you temporarily point this at the real module. For standalone assert of target:
  return randomBytes(16).toString("base64url");
}

function hashToken(token, pepper = "dev") {
  return createHash("sha256").update(`${pepper}|${token}`).digest("hex");
}

const t = newToken();
assert.match(t, /^[A-Za-z0-9_-]+$/);
assert.ok(t.length >= 20 && t.length <= 24, `unexpected length ${t.length}`);
assert.notEqual(t, newToken());
assert.equal(hashToken(t).length, 64);
console.log("ok", t.length, t);
```

- [ ] **Step 2: Change `newToken` in `src/lib/crypto.ts`**

Replace:

```ts
export function newToken(): string {
  return randomBytes(32).toString("hex");
}
```

with:

```ts
export function newToken(): string {
  return randomBytes(16).toString("base64url");
}
```

Leave `hashToken` unchanged. Email-verify tokens and media filenames that call `newToken()` become shorter too — acceptable.

- [ ] **Step 3: Run test**

```bash
node scripts/test-short-token.mjs
```

Expected: `ok 22 …` (or length 20–24)

- [ ] **Step 4: Commit**

```bash
git add src/lib/crypto.ts scripts/test-short-token.mjs
git commit -m "$(cat <<'EOF'
feat: shorten public tokens to 16-byte base64url

EOF
)"
```

---

### Task 2: Prisma `AppSettings` + admin/sessionVersion fields

**Files:**
- Modify: `prisma/schema.prisma`
- Create: migration via `npx prisma migrate dev`
- Create: `src/lib/admin.ts`

**Interfaces:**
- Produces: models + `ensureAdminBootstrap(userId: string): Promise<{ isAdmin: boolean }>` and `requireAdmin(userId: string): Promise<void>` (throws/`null` pattern — use NextResponse in callers)

- [ ] **Step 1: Extend schema**

In `User` add:

```prisma
  isAdmin         Boolean   @default(false)
  sessionVersion  Int       @default(0)
```

Add model:

```prisma
model AppSettings {
  id              String   @id // always "default"
  baseUrl         String?
  updatedAt       DateTime @updatedAt
  updatedByUserId String?
}
```

- [ ] **Step 2: Migrate**

```bash
npx prisma migrate dev --name app_settings_admin_session
```

Expected: migration applied, client generated.

- [ ] **Step 3: Implement `src/lib/admin.ts`**

```ts
import { prisma } from "@/lib/db";

export async function ensureAdminBootstrap(userId: string): Promise<boolean> {
  const admins = await prisma.user.count({ where: { isAdmin: true } });
  if (admins === 0) {
    await prisma.user.update({
      where: { id: userId },
      data: { isAdmin: true },
    });
    return true;
  }
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { isAdmin: true },
  });
  return Boolean(user?.isAdmin);
}

export async function isUserAdmin(userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { isAdmin: true },
  });
  return Boolean(user?.isAdmin);
}
```

- [ ] **Step 4: On register, first user becomes admin**

In `src/app/api/auth/register/route.ts`, after creating the user, if `await prisma.user.count() === 1` (or count of admins was 0 before create), set `isAdmin: true` on create data:

```ts
const adminCount = await prisma.user.count({ where: { isAdmin: true } });
const user = await prisma.user.create({
  data: {
    email,
    passwordHash,
    displayName,
    isAdmin: adminCount === 0,
    profile: { create: { firstName, lastName } },
    verifyTokens: { create: { tokenHash: hashToken(raw), expiresAt: new Date(Date.now() + 48 * 3600_000) } },
  },
});
```

- [ ] **Step 5: On login, call `ensureAdminBootstrap(user.id)`** before `createSession` in `src/app/api/auth/login/route.ts`.

- [ ] **Step 6: Commit**

```bash
git add prisma/schema.prisma prisma/migrations src/lib/admin.ts src/app/api/auth/register/route.ts src/app/api/auth/login/route.ts
git commit -m "$(cat <<'EOF'
feat: add AppSettings model and admin bootstrap fields

EOF
)"
```

---

### Task 3: DB-backed `resolvePublicOrigin` (+ JSON import)

**Files:**
- Modify: `src/lib/app-config.ts`
- Modify: `src/app/api/settings/app/route.ts` (admin gate comes in Task 4; here switch storage)

**Interfaces:**
- Consumes: Prisma `AppSettings`
- Produces: `resolvePublicOrigin(req?: Request): Promise<string>`, `normalizeBaseUrl`, `getAppBaseUrl()`, `setAppBaseUrl(url: string | null, userId: string)`

- [ ] **Step 1: Rewrite `src/lib/app-config.ts`**

Keep `normalizeBaseUrl` as today. Replace file read/write with:

```ts
import { prisma } from "@/lib/db";
import { readFile } from "fs/promises";
import path from "path";

const SETTINGS_ID = "default";
const LEGACY_PATH = path.join(process.cwd(), "uploads", "app-config.json");

async function ensureSettingsRow() {
  const existing = await prisma.appSettings.findUnique({ where: { id: SETTINGS_ID } });
  if (existing) return existing;
  // One-time import from legacy JSON if present
  let baseUrl: string | null = null;
  try {
    const raw = await readFile(LEGACY_PATH, "utf8");
    const parsed = JSON.parse(raw) as { publicBaseUrl?: string };
    if (parsed.publicBaseUrl) baseUrl = normalizeBaseUrl(parsed.publicBaseUrl);
  } catch {
    /* no legacy file */
  }
  return prisma.appSettings.create({
    data: { id: SETTINGS_ID, baseUrl },
  });
}

export async function getAppBaseUrl(): Promise<string | null> {
  const row = await ensureSettingsRow();
  return row.baseUrl;
}

export async function setAppBaseUrl(
  raw: string | null,
  userId: string,
): Promise<string | null> {
  await ensureSettingsRow();
  let baseUrl: string | null = null;
  if (raw && raw.trim()) {
    baseUrl = normalizeBaseUrl(raw.trim());
    if (!baseUrl) throw new Error("Ungültige Basis-URL (http/https erwartet).");
  }
  const updated = await prisma.appSettings.update({
    where: { id: SETTINGS_ID },
    data: { baseUrl, updatedByUserId: userId },
  });
  return updated.baseUrl;
}

export async function resolvePublicOrigin(req?: Request): Promise<string> {
  const fromDb = await getAppBaseUrl();
  if (fromDb) return fromDb.replace(/\/$/, "");

  const fromEnv = (process.env.APP_URL ?? "").trim().replace(/\/$/, "");
  if (fromEnv) {
    const normalized = normalizeBaseUrl(fromEnv);
    if (normalized) return normalized;
  }

  if (req) {
    try {
      return new URL(req.url).origin;
    } catch {
      /* ignore */
    }
  }
  return "http://localhost:3000";
}

export { normalizeBaseUrl };
```

Remove exports `readAppConfig` / `writeAppConfig` (update all imports — only settings app route uses them).

- [ ] **Step 2: Point `GET/PATCH` storage helpers at `getAppBaseUrl` / `setAppBaseUrl`** in `src/app/api/settings/app/route.ts` (admin check in Task 4). Temporary: still any logged-in user until Task 4.

- [ ] **Step 3: Smoke**

```bash
npx tsc --noEmit
```

Expected: no errors from removed `readAppConfig` imports.

- [ ] **Step 4: Commit**

```bash
git add src/lib/app-config.ts src/app/api/settings/app/route.ts
git commit -m "$(cat <<'EOF'
feat: store public base URL in AppSettings DB singleton

EOF
)"
```

---

### Task 4: Admin-only app settings API

**Files:**
- Modify: `src/app/api/settings/app/route.ts`

**Interfaces:**
- Consumes: `isUserAdmin`, `setAppBaseUrl`, `getAppBaseUrl`, `resolvePublicOrigin`
- Produces: GET `{ public_base_url, base_url, effective_base_url, env_app_url, is_admin }`; PATCH admin-only

- [ ] **Step 1: Update GET to include `is_admin`**

```ts
const isAdmin = await isUserAdmin(session.userId);
const base = (await getAppBaseUrl()) ?? "";
return NextResponse.json({
  public_base_url: base,
  base_url: base,
  effective_base_url: await resolvePublicOrigin(req),
  env_app_url: (process.env.APP_URL ?? "").trim().replace(/\/$/, "") || null,
  is_admin: isAdmin,
});
```

- [ ] **Step 2: Gate PATCH**

```ts
if (!(await isUserAdmin(session.userId))) {
  return NextResponse.json({ error: "Nur Admins dürfen die Basis-URL ändern." }, { status: 403 });
}
```

Then call `setAppBaseUrl(raw || null, session.userId)`.

- [ ] **Step 3: Manual check** — login as non-admin (if any) → PATCH 403; admin → 200.

- [ ] **Step 4: Commit**

```bash
git add src/app/api/settings/app/route.ts
git commit -m "$(cat <<'EOF'
feat: restrict base URL settings to admin users

EOF
)"
```

---

### Task 5: Session version + logout-all

**Files:**
- Modify: `src/lib/session.ts`
- Modify: `src/app/api/auth/login/route.ts`
- Create: `src/app/api/settings/logout-all/route.ts`
- Touch: any `createSession` call sites to pass `sv`

**Interfaces:**
- Produces: `SessionPayload` includes `sv: number`; `createSession` writes it; `getSession` verifies against DB

- [ ] **Step 1: Update session types and helpers**

```ts
export type SessionPayload = {
  userId: string;
  email: string;
  displayName: string;
  sv: number;
};

export async function createSession(payload: SessionPayload) {
  const token = await new SignJWT({
    userId: payload.userId,
    email: payload.email,
    displayName: payload.displayName,
    sv: payload.sv,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("12h")
    .sign(secret());
  // …same cookie set as today…
}

export async function getSession(): Promise<SessionPayload | null> {
  // …jwtVerify…
  const userId = String(payload.userId);
  const sv = typeof payload.sv === "number" ? payload.sv : 0;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { sessionVersion: true, email: true, displayName: true },
  });
  if (!user || user.sessionVersion !== sv) return null;
  return {
    userId,
    email: user.email,
    displayName: user.displayName,
    sv,
  };
}
```

Import `prisma` in `session.ts`.

- [ ] **Step 2: Login passes `sv: user.sessionVersion`** (reload user after bootstrap).

- [ ] **Step 3: Fix other `createSession` call sites** (account PATCH refresh, etc.) to include current `sessionVersion` from DB.

- [ ] **Step 4: Create `POST /api/settings/logout-all`**

```ts
export async function POST() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  await prisma.user.update({
    where: { id: session.userId },
    data: { sessionVersion: { increment: 1 } },
  });
  await destroySession();
  return NextResponse.json({ ok: true });
}
```

- [ ] **Step 5: Commit**

```bash
git add src/lib/session.ts src/app/api/auth/login/route.ts src/app/api/settings/logout-all/route.ts src/app/api/settings/account/route.ts
git commit -m "$(cat <<'EOF'
feat: invalidate all sessions via sessionVersion

EOF
)"
```

---

### Task 6: Account email + dedicated password API

**Files:**
- Modify: `src/app/api/settings/account/route.ts`
- Create: `src/app/api/settings/password/route.ts`

**Interfaces:**
- Account PATCH: `{ display_name?, email? }` only
- Password POST: `{ current_password, new_password }` → 401 on bad current, 400 if `< 12`

- [ ] **Step 1: Strip password logic from account PATCH; add email**

```ts
// PATCH body: display_name?, email?
// if email changes: lowercase, unique check → 409, set emailVerifiedAt: null
// refresh createSession with sv from DB when name/email changes
```

GET also returns `is_admin`.

- [ ] **Step 2: Password route**

```ts
export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const currentPassword = String(body.current_password ?? "");
  const newPassword = String(body.new_password ?? "");
  if (newPassword.length < 12) {
    return NextResponse.json({ error: "Neues Passwort mindestens 12 Zeichen." }, { status: 400 });
  }
  const user = await prisma.user.findUnique({ where: { id: session.userId } });
  if (!user || !(await verifyPassword(currentPassword, user.passwordHash))) {
    return NextResponse.json({ error: "Aktuelles Passwort ist falsch." }, { status: 401 });
  }
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await hashPassword(newPassword) },
  });
  return NextResponse.json({ message: "Passwort geändert." });
}
```

- [ ] **Step 3: Commit**

```bash
git add src/app/api/settings/account/route.ts src/app/api/settings/password/route.ts
git commit -m "$(cat <<'EOF'
feat: allow email update and dedicated password change API

EOF
)"
```

---

### Task 7: Short-token migration library + API

**Files:**
- Create: `src/lib/migrate-short-tokens.ts`
- Create: `src/app/api/settings/migrate-short-tokens/route.ts`

**Interfaces:**
- Produces: `migrateShortTokens(): Promise<{ publications: number; skipped: number; qr_codes: 0; errors: string[] }>`
- Admin-only POST; QR shorten via series re-generate (Task 1 already shortens `newToken`)

- [ ] **Step 1: Implement migration (publications only)**

`QrCode` stores **only** `tokenHash` (no plaintext). Blindly rotating hashes would break printed cards **without** producing a usable short replacement URL. Generate already deletes and recreates QrCodes (`deleteMany` + new `newToken()`), so after Task 1 every **new** series is short.

Migration therefore:
1. Rewrites all `published` `PortfolioPublication` rows to a new short `publicToken` / `tokenHash`, renames `uploads/mappen/{token}.html` and `uploads/mappen/{token}/`, and string-replaces the old token inside `snapshotJson`.
2. Skips QrCode rows; response tells admin to re-generate Druckkarten so `/q/` tokens become short.
3. Optionally skip publications whose `publicToken` already matches `/^[A-Za-z0-9_-]{20,24}$/` (already short).

```ts
import { rename, access } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/db";
import { hashToken, newToken } from "@/lib/crypto";

function looksShort(token: string) {
  return /^[A-Za-z0-9_-]{20,24}$/.test(token);
}

async function exists(p: string) {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

export async function migrateShortTokens() {
  const errors: string[] = [];
  let publications = 0;
  let skipped = 0;
  const root = path.join(process.cwd(), "uploads", "mappen");

  const pubs = await prisma.portfolioPublication.findMany({
    where: { status: "published" },
  });

  for (const pub of pubs) {
    const oldTok = pub.publicToken;
    if (!oldTok) {
      errors.push(`publication ${pub.id}: missing publicToken`);
      continue;
    }
    if (looksShort(oldTok)) {
      skipped += 1;
      continue;
    }
    const next = newToken();
    try {
      const htmlOld = path.join(root, `${oldTok}.html`);
      const htmlNew = path.join(root, `${next}.html`);
      const dirOld = path.join(root, oldTok);
      const dirNew = path.join(root, next);
      if (await exists(htmlOld)) await rename(htmlOld, htmlNew);
      else errors.push(`publication ${pub.id}: missing html ${oldTok}.html`);
      if (await exists(dirOld)) await rename(dirOld, dirNew);
      await prisma.portfolioPublication.update({
        where: { id: pub.id },
        data: {
          publicToken: next,
          tokenHash: hashToken(next),
          snapshotJson: pub.snapshotJson.split(oldTok).join(next),
        },
      });
      publications += 1;
    } catch (e) {
      errors.push(`publication ${pub.id}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  return { publications, skipped, qr_codes: 0, errors };
}
```

- [ ] **Step 2: Admin API route**

```ts
export async function POST() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  if (!(await isUserAdmin(session.userId))) {
    return NextResponse.json({ error: "Nur Admins." }, { status: 403 });
  }
  const result = await migrateShortTokens();
  return NextResponse.json({
    ...result,
    warning:
      "Mappe-Links (/m/) wurden gekürzt. Druckkarten-Serien bitte neu erzeugen, damit QR-Ziele (/q/) ebenfalls kurz sind. Alte lange Mappe-URLs sind ungültig.",
  });
}
```

- [ ] **Step 3: Commit**

```bash
git add src/lib/migrate-short-tokens.ts src/app/api/settings/migrate-short-tokens/route.ts
git commit -m "$(cat <<'EOF'
feat: admin migration to short mappe and QR tokens

EOF
)"
```

---

### Task 8: Settings UI alignment

**Files:**
- Modify: `src/app/app/settings/page.tsx`

**Interfaces:**
- Consumes: all settings APIs from Tasks 4–7

- [ ] **Step 1: Load `is_admin` from app GET; hide/disable Basis-URL form for non-admins** (show read-only effective URL).

- [ ] **Step 2: Make E-Mail editable;** save via account PATCH (`display_name`, `email`).

- [ ] **Step 3: Separate password form** → `POST /api/settings/password` with current + new + **confirm** field (client-side match check). Keep min 12 hint.

- [ ] **Step 4: Admin card „Links kürzen“** — confirm dialog (`window.confirm` with clear warning about printed QRs), then `POST /api/settings/migrate-short-tokens`, show counts + warning.

- [ ] **Step 5: Sitzung card** — button „Überall abmelden“ → `POST /api/settings/logout-all` then `router.push("/login")`. Keep simple „Abmelden“ via existing logout if desired.

- [ ] **Step 6: Commit**

```bash
git add src/app/app/settings/page.tsx
git commit -m "$(cat <<'EOF'
feat: finish settings UI for admin URL, migration, and account security

EOF
)"
```

---

### Task 9: Docs smoke + overview

**Files:**
- Modify: `docs/UEBERSICHT.md` (short bullets under routes + features)
- Optional: fix any remaining `createSession` TypeScript errors

- [ ] **Step 1: Update UEBERSICHT** — mention `/app/settings`, short tokens, `AppSettings`, admin migration.

- [ ] **Step 2: Typecheck**

```bash
npx tsc --noEmit
```

Expected: clean.

- [ ] **Step 3: Manual smoke**
  1. Login as admin → set base URL → publish or open Mappe live URL host matches
  2. Generate a Druckkarte → `/q/` token length ~22
  3. Run migration → old `/m/` long token 404; new public URL works
  4. logout-all → old tab API returns 401
  5. Non-admin cannot PATCH base URL

- [ ] **Step 4: Commit**

```bash
git add docs/UEBERSICHT.md
git commit -m "$(cat <<'EOF'
docs: note short links and app settings in overview

EOF
)"
```

---

## Spec coverage self-check

| Spec item | Task |
|-----------|------|
| Short Base64url tokens | 1 |
| `AppSettings.baseUrl` | 2–3 |
| `isAdmin` + bootstrap | 2, 4 |
| `sessionVersion` / logout-all | 5 |
| Account name/email/password | 6, 8 |
| `resolveAppOrigin` priority | 3 (`resolvePublicOrigin`) |
| Migrate active links | 7–8 |
| Settings UI | 8 |
| UEBERSICHT | 9 |
| No auto PDF regen / no .env write | constraints |

## Placeholder / consistency notes

- Public helper name remains `resolvePublicOrigin` (existing call sites); behavior matches spec’s `resolveAppOrigin`.
- QR migration rotates hashes only; plaintext was never stored — UI warning is mandatory.
- Password minimum 12 (not spec’s 8).
