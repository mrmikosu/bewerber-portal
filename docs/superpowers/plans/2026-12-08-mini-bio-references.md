# Mini-Bio, Abschluss & Referenzen Implementation Plan

> **For agentic workers:** Implement task-by-task. Steps use checkbox syntax.

**Goal:** Add profile mini-bio for Druckkarten, show highest degree under the name on cards, and support Mappe-only references with URL + logo.

**Architecture:** `Profile.miniBio` feeds the steckbrief; degree line comes from `CareerEntry.isHighestDegree`; new `Reference` model + media upload; Mappe section `references` in snapshot HTML.

**Tech Stack:** Next.js 15, Prisma/SQLite, existing profile/career/media patterns, pdf-lib Druckkarten.

**Spec:** `docs/superpowers/specs/2026-12-08-mini-bio-references-design.md`

## Tasks

- [ ] Task 1: Prisma `miniBio` + `Reference` + migration
- [ ] Task 2: Steckbrief (`degree`, miniBio limits, no duplicate Abschluss fact) + PDF paint degree line + Visitenkarte bio
- [ ] Task 3: Profile API + UI for `miniBio`
- [ ] Task 4: References API + logo upload + Profil UI
- [ ] Task 5: Publish snapshot + `references` section in all Mappe templates + settings UI
- [ ] Task 6: Smoke (steckbrief + typecheck); update UEBERSICHT briefly if needed
