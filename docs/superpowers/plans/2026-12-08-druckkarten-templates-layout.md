# Druckkarten Templates + Layout Implementation Plan

> **For agentic workers:** Implement task-by-task. Steps use checkbox syntax.

**Goal:** Fix A6/A5 text truncation via priority layout; add 5 BW + 5 color templates without black outer frames.

**Architecture:** Extend template registry; palette/frame/photo branches in `pdf.ts`; budget remaining height after name/degree/headline for secondary content.

**Tech Stack:** TypeScript, pdf-lib, existing Kurzinfo PDF pipeline

## Global Constraints

- No new black outer frames on Druckkarten templates
- Priority: Name → degree → Headline before bio/facts
- Existing template IDs remain valid

---

### Task 1: Registry + photo variants

- [x] Add 10 IDs/meta to `kurzinfo-templates.ts`
- [x] Map photo shapes in `print-photo.ts`

### Task 2: PDF palettes, frames, photo layout

- [x] `paletteFor` + frame drawing for new templates
- [x] `layoutPhoto` branches (reuse circle/rect/band patterns)

### Task 3: A6/A5 priority body

- [x] After header, measure remaining height to QR zone
- [x] Allocate maxLines for quote → bio → facts → skills from budget
- [x] Never draw secondary lines below `bodyMinY`

### Task 4: Verify

- [x] Typecheck / build
- [x] Spot-check template list in UI resolves all IDs
