"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Card, Input, PageHeader } from "@/components/ui";

export default function SettingsPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [publicBaseUrl, setPublicBaseUrl] = useState("");
  const [effectiveBaseUrl, setEffectiveBaseUrl] = useState("");
  const [envAppUrl, setEnvAppUrl] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [accountMsg, setAccountMsg] = useState<string | null>(null);
  const [accountErr, setAccountErr] = useState<string | null>(null);
  const [passwordMsg, setPasswordMsg] = useState<string | null>(null);
  const [passwordErr, setPasswordErr] = useState<string | null>(null);
  const [appMsg, setAppMsg] = useState<string | null>(null);
  const [appErr, setAppErr] = useState<string | null>(null);
  const [migrateMsg, setMigrateMsg] = useState<string | null>(null);
  const [migrateErr, setMigrateErr] = useState<string | null>(null);
  const [migrateWarning, setMigrateWarning] = useState<string | null>(null);
  const [sessionErr, setSessionErr] = useState<string | null>(null);
  const [busyAccount, setBusyAccount] = useState(false);
  const [busyPassword, setBusyPassword] = useState(false);
  const [busyApp, setBusyApp] = useState(false);
  const [busyMigrate, setBusyMigrate] = useState(false);
  const [busyLogoutAll, setBusyLogoutAll] = useState(false);
  const [loadErr, setLoadErr] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const [accountRes, appRes] = await Promise.all([
          fetch("/api/settings/account"),
          fetch("/api/settings/app"),
        ]);
        const account = await accountRes.json().catch(() => ({}));
        const app = await appRes.json().catch(() => ({}));
        if (!accountRes.ok) {
          setLoadErr(account.error ?? "Konto konnte nicht geladen werden.");
          return;
        }
        if (!appRes.ok) {
          setLoadErr(app.error ?? "App-Einstellungen konnten nicht geladen werden.");
          return;
        }
        setEmail(account.email ?? "");
        setDisplayName(account.display_name ?? "");
        setPublicBaseUrl(app.public_base_url ?? "");
        setEffectiveBaseUrl(app.effective_base_url ?? "");
        setEnvAppUrl(app.env_app_url ?? null);
        setIsAdmin(Boolean(app.is_admin));
      } catch {
        setLoadErr("Einstellungen konnten nicht geladen werden.");
      }
    })();
  }, []);

  async function saveAccount(e: FormEvent) {
    e.preventDefault();
    setBusyAccount(true);
    setAccountErr(null);
    setAccountMsg(null);
    const res = await fetch("/api/settings/account", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ display_name: displayName, email }),
    });
    const data = await res.json().catch(() => ({}));
    setBusyAccount(false);
    if (!res.ok) {
      setAccountErr(data.error ?? "Speichern fehlgeschlagen");
      return;
    }
    setEmail(data.email ?? email);
    setDisplayName(data.display_name ?? displayName);
    setAccountMsg(data.message ?? "Gespeichert.");
  }

  async function savePassword(e: FormEvent) {
    e.preventDefault();
    setPasswordErr(null);
    setPasswordMsg(null);
    if (newPassword !== confirmPassword) {
      setPasswordErr("Neues Passwort und Bestätigung stimmen nicht überein.");
      return;
    }
    if (newPassword.length < 12) {
      setPasswordErr("Neues Passwort mindestens 12 Zeichen.");
      return;
    }
    setBusyPassword(true);
    const res = await fetch("/api/settings/password", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        current_password: currentPassword,
        new_password: newPassword,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setBusyPassword(false);
    if (!res.ok) {
      setPasswordErr(data.error ?? "Passwort ändern fehlgeschlagen");
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setPasswordMsg(data.message ?? "Passwort geändert.");
  }

  async function saveApp(e: FormEvent) {
    e.preventDefault();
    if (!isAdmin) return;
    setBusyApp(true);
    setAppErr(null);
    setAppMsg(null);
    const res = await fetch("/api/settings/app", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ public_base_url: publicBaseUrl }),
    });
    const data = await res.json().catch(() => ({}));
    setBusyApp(false);
    if (!res.ok) {
      setAppErr(data.error ?? "Speichern fehlgeschlagen");
      return;
    }
    setPublicBaseUrl(data.public_base_url ?? "");
    setEffectiveBaseUrl(data.effective_base_url ?? "");
    setAppMsg(data.message ?? "Gespeichert.");
  }

  async function migrateLinks() {
    if (!isAdmin) return;
    const ok = window.confirm(
      "Mappe-Links (/m/) werden gekürzt. Bereits gedruckte QR-Codes und lange Mappe-URLs werden ungültig. Druckkarten-Serien bitte danach neu erzeugen. Fortfahren?",
    );
    if (!ok) return;
    setBusyMigrate(true);
    setMigrateErr(null);
    setMigrateMsg(null);
    setMigrateWarning(null);
    const res = await fetch("/api/settings/migrate-short-tokens", { method: "POST" });
    const data = await res.json().catch(() => ({}));
    setBusyMigrate(false);
    if (!res.ok) {
      setMigrateErr(data.error ?? "Migration fehlgeschlagen");
      return;
    }
    const pubs = data.publications ?? 0;
    const skipped = data.skipped ?? 0;
    const qr = data.qr_codes ?? 0;
    const errCount = Array.isArray(data.errors) ? data.errors.length : 0;
    setMigrateMsg(
      `Migration abgeschlossen: ${pubs} Mappe(n) gekürzt, ${skipped} übersprungen, ${qr} QR-Code(s).` +
        (errCount ? ` ${errCount} Fehler.` : ""),
    );
    if (data.warning) setMigrateWarning(String(data.warning));
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  async function logoutAll() {
    setBusyLogoutAll(true);
    setSessionErr(null);
    const res = await fetch("/api/settings/logout-all", { method: "POST" });
    setBusyLogoutAll(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setSessionErr(data.error ?? "Abmelden fehlgeschlagen");
      return;
    }
    router.push("/login");
  }

  return (
    <div className="space-y-[var(--s-6)]">
      <PageHeader
        eyebrow="Konto"
        title="Einstellungen"
        description="Anzeigename, E-Mail, Passwort und die globale Basis-URL für Mappe- und QR-Links."
      />

      {loadErr ? (
        <p className="text-sm text-danger" role="alert">
          {loadErr}
        </p>
      ) : null}

      <Card title="Konto" description="E-Mail und Anzeigename für Ihr Konto.">
        <form onSubmit={(e) => void saveAccount(e)} className="max-w-lg space-y-3">
          {accountErr ? (
            <p className="text-sm text-danger" role="alert">
              {accountErr}
            </p>
          ) : null}
          {accountMsg ? <p className="text-sm text-success">{accountMsg}</p> : null}
          <Input
            label="E-Mail"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
          />
          <Input
            label="Anzeigename"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
          />
          <Button type="submit" disabled={busyAccount}>
            {busyAccount ? "…" : "Konto speichern"}
          </Button>
        </form>
      </Card>

      <Card
        title="Passwort"
        description="Passwort ändern. Neues Passwort mindestens 12 Zeichen."
      >
        <form onSubmit={(e) => void savePassword(e)} className="max-w-lg space-y-3">
          {passwordErr ? (
            <p className="text-sm text-danger" role="alert">
              {passwordErr}
            </p>
          ) : null}
          {passwordMsg ? <p className="text-sm text-success">{passwordMsg}</p> : null}
          <Input
            label="Aktuelles Passwort"
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            autoComplete="current-password"
          />
          <Input
            label="Neues Passwort"
            type="password"
            required
            minLength={12}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            autoComplete="new-password"
            hint="Mindestens 12 Zeichen."
          />
          <Input
            label="Neues Passwort bestätigen"
            type="password"
            required
            minLength={12}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            autoComplete="new-password"
          />
          <Button type="submit" disabled={busyPassword}>
            {busyPassword ? "…" : "Passwort ändern"}
          </Button>
        </form>
      </Card>

      <Card
        title="Basis-URL"
        description={
          isAdmin
            ? "Globale öffentliche Domain für Mappe-Links und Druckkarten-QR-Codes. Ohne Eintrag gilt APP_URL bzw. die aktuelle Server-Adresse."
            : "Wirksame öffentliche Domain für Mappe-Links und QR-Codes. Nur Admins können die Basis-URL ändern."
        }
      >
        {isAdmin ? (
          <form onSubmit={(e) => void saveApp(e)} className="max-w-lg space-y-3">
            {appErr ? (
              <p className="text-sm text-danger" role="alert">
                {appErr}
              </p>
            ) : null}
            {appMsg ? <p className="text-sm text-success">{appMsg}</p> : null}
            <Input
              label="Öffentliche Basis-URL"
              placeholder="https://mappe.example.com"
              value={publicBaseUrl}
              onChange={(e) => setPublicBaseUrl(e.target.value)}
            />
            <p className="text-xs text-muted">
              Wirksam jetzt: <span className="text-text">{effectiveBaseUrl || "—"}</span>
              {envAppUrl ? (
                <>
                  {" "}
                  · .env APP_URL: <span className="text-text">{envAppUrl}</span>
                </>
              ) : null}
            </p>
            <p className="text-xs text-muted">
              Die Bewerbungsmappe ist ein geheimer Link ohne Extra-Passwort. Feld leeren setzt auf den
              Fallback zurück.
            </p>
            <Button type="submit" disabled={busyApp}>
              {busyApp ? "…" : "Basis-URL speichern"}
            </Button>
          </form>
        ) : (
          <div className="max-w-lg space-y-3">
            <Input
              label="Wirksame Basis-URL"
              value={effectiveBaseUrl || "—"}
              readOnly
              disabled
            />
            {envAppUrl ? (
              <p className="text-xs text-muted">
                .env APP_URL: <span className="text-text">{envAppUrl}</span>
              </p>
            ) : null}
          </div>
        )}
      </Card>

      {isAdmin ? (
        <Card
          title="Links kürzen"
          description="Lange Mappe-Tokens auf kurze URLs migrieren. Betrifft bereits veröffentlichte Mappen."
        >
          <div className="max-w-lg space-y-3">
            {migrateErr ? (
              <p className="text-sm text-danger" role="alert">
                {migrateErr}
              </p>
            ) : null}
            {migrateMsg ? <p className="text-sm text-success">{migrateMsg}</p> : null}
            {migrateWarning ? (
              <p className="text-sm text-danger" role="status">
                {migrateWarning}
              </p>
            ) : null}
            <p className="text-xs text-muted">
              Gedruckte QR-Codes und alte lange Mappe-URLs werden ungültig. Druckkarten-Serien danach neu
              erzeugen.
            </p>
            <Button
              type="button"
              variant="danger"
              disabled={busyMigrate}
              onClick={() => void migrateLinks()}
            >
              {busyMigrate ? "…" : "Links kürzen"}
            </Button>
          </div>
        </Card>
      ) : null}

      <Card title="Sitzung" description="Dieses Gerät oder alle Sitzungen beenden.">
        <div className="flex flex-wrap gap-3">
          {sessionErr ? (
            <p className="w-full text-sm text-danger" role="alert">
              {sessionErr}
            </p>
          ) : null}
          <Button type="button" variant="secondary" onClick={() => void logout()}>
            Abmelden
          </Button>
          <Button
            type="button"
            variant="danger"
            disabled={busyLogoutAll}
            onClick={() => void logoutAll()}
          >
            {busyLogoutAll ? "…" : "Überall abmelden"}
          </Button>
        </div>
      </Card>
    </div>
  );
}
