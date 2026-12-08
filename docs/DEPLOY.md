# Soft-Launch Deploy (eine Maschine)

Ziel: ein Node-Prozess auf einem VPS mit persistentem Speicher für SQLite und Uploads. **Nicht** für Serverless/Vercel ohne Storage-Umbau geeignet.

## Voraussetzungen

- Node.js 20+
- Persistentes Volume für Datenbank + `uploads/`
- Domain mit HTTPS (Reverse-Proxy, z. B. Caddy/nginx)

## Env

```bash
cp .env.example .env
```

Pflicht:

| Variable | Beispiel | Hinweis |
|----------|----------|---------|
| `DATABASE_URL` | `file:./prod.db` | Relativ zu `prisma/` → Datei `prisma/prod.db` auf dem Volume |
| `SESSION_SECRET` | langer Zufallsstring ≥ 32 Zeichen | nie committen |
| `TOKEN_PEPPER` | optional, separat vom Session-Secret | Fallback: `SESSION_SECRET`. Ändern invalidiert Token-Hashes (kein Auto-Remap) |
| `APP_URL` | `https://mappe.example.com` | Fallback-Basis-URL; übersteuerbar in App-Einstellungen |
| `TRUST_PROXY` | `1` hinter Caddy/nginx | Vertraut `x-forwarded-proto/host/for` für öffentliche Origin + Rate-Limit-IP |

## Erster Start

```bash
npm ci
npx prisma migrate deploy
npm run build
npm start
```

Process-Manager (Beispiel systemd):

```ini
[Unit]
Description=Mappenwerk
After=network.target

[Service]
Type=simple
WorkingDirectory=/opt/bewerber-portal
EnvironmentFile=/opt/bewerber-portal/.env
ExecStart=/usr/bin/npm start
Restart=on-failure
User=www-data

[Install]
WantedBy=multi-user.target
```

## Persistenz

Auf dem Volume bzw. außerhalb flüchtiger Container-Schichten halten:

- Prisma-SQLite-Datei (wie in `DATABASE_URL`)
- Verzeichnis `uploads/` (Profilmedien, Mappe-Snapshots, Kurzinfo-PDFs, `app-config.json`)

Medienpfade in der DB sind **relativ** unter `uploads/` (bzw. relativ zum Profilordner). Absolute Legacy-Pfade werden beim Lesen noch akzeptiert. Orphans bereinigen: `node scripts/cleanup-uploads.mjs` (Dry-Run) bzw. `--apply`.

SQLite läuft mit **WAL** + `busy_timeout` (siehe `src/lib/db.ts`).

## Rate-Limit & Proxy

Login/Register/Verify, Dwell und Druckkarten-Generate nutzen ein **In-Memory**-Rate-Limit pro IP (nicht multi-node-fähig). Hinter Reverse-Proxy `TRUST_PROXY=1` setzen, sonst zählen alle Clients als `local`.

## Soft-Launch Auth

Öffentliche Login/Registrierung sind geschlossen (`AUTH_PUBLIC_ENABLED = false` in `src/lib/auth-access.ts`). Bestehende Sessions bleiben gültig. Zum Anlegen eines Kontos lokal kurz öffnen, Seed nutzen, oder DB manuell pflegen — danach Flag wieder schließen und neu bauen.

## Nach Renderer-/Mappe-Änderungen

Bereits veröffentlichte Mappen sind Snapshots. Nach Deploy von Mappe-HTML/CSS/Fonts **einmal neu veröffentlichen**, damit Live-Links den neuen Stand zeigen. Gedruckte QR-Codes bleiben gültig, solange der Token nicht rotiert wird.

## Basis-URL

In **Einstellungen** kann eine globale öffentliche Basis-URL gesetzt werden (`uploads/app-config.json`). Betrifft neue QR-Codes und neu veröffentlichte Mappen. Leeres Feld → `APP_URL` → Request-Origin.
