# YunoHost-Install (Mappenwerk)

Das App-Paket liegt separat: [`mappenwerk_ynh`](https://github.com/mrmikosu/mappenwerk_ynh).

## Ablauf

1. **App-Repo** `bewerber-portal` auf GitHub pushen (Branch `main` oder Release-Tag).
2. In `mappenwerk_ynh/manifest.toml` die Source-URL + `sha256` setzen (`./scripts/pack-source.sh` hilft; nach Tag besser Tag-URL).
3. **mappenwerk_ynh** auf GitHub pushen.
4. Auf dem Server die bestehende **My Webapp** auf `bewerbung.wollgramm.de` entfernen.
5. Installieren:

```bash
sudo yunohost app install https://github.com/mrmikosu/mappenwerk_ynh \
  --args "domain=bewerbung.wollgramm.de&init_main_permission=visitors"
```

6. Ersten Benutzer anlegen (Soft-Launch: Registrierung ist geschlossen — Seed oder kurz `AUTH_PUBLIC_ENABLED` öffnen).

Siehe auch [DEPLOY.md](./DEPLOY.md).
