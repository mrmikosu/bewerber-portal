# Druckkarten: A6/A5 Text-Priorität + 10 neue Vorlagen

## Goal

A6/A5-Druckkarten sollen Text nicht mehr „abschneiden“. Name → Abschluss → Headline haben Vorrang; Bio/Fakten/Leitspruch nutzen nur den Restplatz. Zusätzlich je 5 neue SW- und Farb-Vorlagen in gleicher Druckqualität, **ohne schwarzen Außenrahmen**.

## Layout (A6/A5)

1. Name, höchster Abschluss, Headline werden zuerst gesetzt und nicht zugunsten von Bio/Fakten gekürzt.
2. QR-Zone und Foto-Avoid bleiben harte Grenzen.
3. Nach dem Kopf: verfügbare Höhe bis `bodyMinY` messen.
4. In den Rest (Reihenfolge): Leitspruch → Mini-Bio → ≤3 Fakten → Skills — nur so viele Zeilen, wie passen; kein partielles Abschneiden einer begonnenen Zeile unter der QR-Grenze.
5. Visitenkarte: bestehende Zwei-Spalten-Logik; `minY` bleibt.

## Neue Vorlagen

Bestehende 10 IDs bleiben. Neu:

| ID | Mode | Charakter |
|----|------|-----------|
| `bw_column` | bw | Schmale Grauleiste links |
| `bw_horizon` | bw | Feine Horizontallinie unter Kopf |
| `bw_grid` | bw | Dezentes Raster, offene Kanten |
| `bw_ink` | bw | Starke Typo, Akzentpunkt |
| `bw_folio` | bw | Weiches Grau-Kopfband |
| `color_coral` | color | Koralle-Band, heller Grund |
| `color_moss` | color | Gedämpftes Grün, linker Akzent |
| `color_slate` | color | Schieferblau, Raster ohne Außenrahmen |
| `color_sunset` | color | Warmer Streifen-Akzent |
| `color_paper` | color | Warmes Papier + Lime-Detail |

**Constraint:** Keine neuen schwarzen/vollen Außenrahmen (kein Trauerkarten-Look). `bw_frame` bleibt als bestehende Option.

## Files

- `src/lib/kurzinfo-templates.ts` — IDs + Meta
- `src/lib/print-photo.ts` — Foto-Varianten
- `src/lib/pdf.ts` — Paletten, Frames, Foto-Layout, Prioritäts-Body

## Out of scope

- Visitenkarten-Redesign, QR-Stil, Backup, Onboarding
