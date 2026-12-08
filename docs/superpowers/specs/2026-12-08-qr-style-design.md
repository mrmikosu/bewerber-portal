# QR-Style Design (2026-12-08)

## Goal
Kurzinfo-QR-Codes gestalterisch anpassen wie bei QRCode Monkey (Farben, Formen, Logo), ohne volle Vorlagen-Galerie.

## Scope (approved)
- Farben: Vorder-/Hintergrund, optional Verlauf
- Formen: Module + Augen (square / dots / rounded)
- Logo: keines | Bewerbungsfoto | Upload
- Speicherort: Profil-Standard (`Profile.qrStyleJson`) + Override pro Serie (`ShortCard.qrStyleJson`)
- Library: styled QR (`qr-code-styling` Familie), Error Correction `H`
- Live-Vorschau im Editor; Generate/Preview nutzen denselben Style
- Alle Exemplare einer Serie teilen den Style (nur URL/Code anders)

## Out of scope
- Monkey-Vorlagen-Galerie
- Transparenter Spezial-Druckexport
- Style-Update ohne Neu-Generierung bestehender Codes

## Data
```json
{
  "fg": "#0f172a",
  "bg": "#ffffff",
  "gradient": null,
  "dotsType": "rounded",
  "cornersSquareType": "extra-rounded",
  "cornersDotType": "dot",
  "logoSource": "none",
  "logoPath": null,
  "logoSize": 0.22
}
```

## UX
- Profil: QR-Design-Karte mit Live-Preview + Speichern
- Kurzinfo: Style-Editor (Profil übernehmen / abweichend); Style fließt in Serie-Generate

## Generation
- Server rendert SVG + PNG mit Style + optionalem Logo
- PDF bindet gestylte PNG ein
