# Kurzinfo Steckbrief Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Auto-build Kurzinfo content from CV facts + short bio + claim quote with format-aware PDF layout; move QR design UI out of Profil into Kurzinfos only.

**Architecture:** Expand `profileKurzinfoContent` into a structured steckbrief (`title`, `subtitle`, `quote`, `bio`, `facts[]`, `contact`, `skills[]`) sized by `printSize`. Pass structure into `buildKurzinfoPdf` / series PDF painters. Strip QR editor from profil page; simplify kurzinfos QR UI to always-on series style.

**Tech Stack:** TypeScript, Prisma (existing models), pdf-lib, Next.js App Router

---

### Task 1: Content engine

**Files:**
- Modify: `src/lib/kurzinfo-content.ts`
- Modify: `src/app/api/kurzinfos/route.ts`
- Modify: `src/app/api/kurzinfos/preview/route.ts`
- Modify: `src/app/api/kurzinfos/[id]/generate/route.ts`

- [ ] Extend source type with `claimQuote`, `skills`, career entries, `printSize`
- [ ] Implement fact selection (current/latest job, highest/latest education, featured up to 3)
- [ ] Truncate bio/quote by print size
- [ ] Wire APIs to load careers + pass `print_size`

### Task 2: PDF layout zones

**Files:**
- Modify: `src/lib/pdf.ts`

- [ ] Extend paint context with `quote`, `bio`, `facts`, `contact` (keep `body` as fallback join for compatibility)
- [ ] Draw zoned layout per size (card: no bio; A6/A5: quote + bio + facts)
- [ ] Preserve existing template palettes / frames / QR plate

### Task 3: QR design only in Kurzinfos

**Files:**
- Modify: `src/app/app/profil/page.tsx` (remove QR section, logo handlers used only for QR)
- Modify: `src/app/app/kurzinfos/page.tsx` (always show editor; drop override toggle)
- Optionally keep silent `profile.qrStyleJson` seed from series save

### Task 4: Verify

- [ ] Smoke: content for Michael profile (facts include featured + degree)
- [ ] Smoke: business_card / a6 / a5 PDF page generation
- [ ] `npm run build`
