# Career / Bildung Priorisierung (2026-12-08)

## Goal
Profil-Stationen typisieren, priorisieren und höchsten Bildungsabschluss ausweisen.

## Data
- `CareerEntry.kind`: `job` | `education` | `project`
- `featured`: boolean
- `isHighestDegree`: boolean (nur education; unique per profile via app logic)

## UI
- Typ, Featured, Höchster Abschluss, ↑↓ Sortierung, Bearbeiten/Löschen

## Mappe
- Snapshot carries kind/featured/isHighestDegree; timeline emphasizes featured + degree label
