"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { notifyOnboardingReset } from "@/components/AppClientChrome";
import { Button, Card, Input, LabelWithTip, PageHeader, Tooltip } from "@/components/ui";

type BackupPreview = {
  careers: number;
  references: number;
  documents: number;
  has_photo: boolean;
  has_video: boolean;
  has_qr_logo: boolean;
  warnings: string[];
  exported_at?: string | null;
};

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
  const [onboardingCompleted, setOnboardingCompleted] = useState<boolean | null>(null);
  const [onboardingMsg, setOnboardingMsg] = useState<string | null>(null);
  const [onboardingErr, setOnboardingErr] = useState<string | null>(null);
  const [busyOnboarding, setBusyOnboarding] = useState(false);
  const [busyBackupExport, setBusyBackupExport] = useState(false);
  const [busyBackupImport, setBusyBackupImport] = useState(false);
  const [backupErr, setBackupErr] = useState<string | null>(null);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);
  const [backupPreview, setBackupPreview] = useState<BackupPreview | null>(null);
  const [backupFile, setBackupFile] = useState<File | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    if (!helpOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setHelpOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [helpOpen]);

  useEffect(() => {
    void (async () => {
      try {
        const [accountRes, appRes, onboardingRes] = await Promise.all([
          fetch("/api/settings/account"),
          fetch("/api/settings/app"),
          fetch("/api/settings/onboarding"),
        ]);
        const account = await accountRes.json().catch(() => ({}));
        const app = await appRes.json().catch(() => ({}));
        const onboarding = await onboardingRes.json().catch(() => ({}));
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
        if (onboardingRes.ok) {
          setOnboardingCompleted(Boolean(onboarding.completed));
        }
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

  async function resetOnboarding() {
    setBusyOnboarding(true);
    setOnboardingErr(null);
    setOnboardingMsg(null);
    const res = await fetch("/api/settings/onboarding", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ completed: false }),
    });
    const data = await res.json().catch(() => ({}));
    setBusyOnboarding(false);
    if (!res.ok) {
      setOnboardingErr(data.error ?? "Onboarding konnte nicht zurückgesetzt werden.");
      return;
    }
    setOnboardingCompleted(false);
    setOnboardingMsg("Onboarding wird erneut angezeigt.");
    notifyOnboardingReset();
  }

  async function downloadBackup() {
    setBusyBackupExport(true);
    setBackupErr(null);
    setBackupMsg(null);
    try {
      const res = await fetch("/api/backup/export");
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setBackupErr(data.error ?? "Backup konnte nicht erstellt werden.");
        return;
      }
      const blob = await res.blob();
      const cd = res.headers.get("content-disposition") ?? "";
      const match = /filename="?([^";]+)"?/i.exec(cd);
      const name = match?.[1] ?? `bewerber-backup-${new Date().toISOString().slice(0, 10)}.zip`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      a.click();
      URL.revokeObjectURL(url);
      setBackupMsg("Backup heruntergeladen.");
    } catch {
      setBackupErr("Backup-Download fehlgeschlagen.");
    } finally {
      setBusyBackupExport(false);
    }
  }

  async function previewBackup(file: File) {
    setBusyBackupImport(true);
    setBackupErr(null);
    setBackupMsg(null);
    setBackupPreview(null);
    setBackupFile(file);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("confirm", "false");
      const res = await fetch("/api/backup/import", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBackupFile(null);
        setBackupErr(data.error ?? "Backup ungültig.");
        return;
      }
      setBackupPreview({
        careers: Number(data.careers ?? 0),
        references: Number(data.references ?? 0),
        documents: Number(data.documents ?? 0),
        has_photo: Boolean(data.has_photo),
        has_video: Boolean(data.has_video),
        has_qr_logo: Boolean(data.has_qr_logo),
        warnings: Array.isArray(data.warnings) ? data.warnings.map(String) : [],
        exported_at: data.exported_at ?? null,
      });
    } catch {
      setBackupFile(null);
      setBackupErr("Vorschau fehlgeschlagen.");
    } finally {
      setBusyBackupImport(false);
    }
  }

  async function confirmBackupImport() {
    if (!backupFile) return;
    setBusyBackupImport(true);
    setBackupErr(null);
    setBackupMsg(null);
    try {
      const fd = new FormData();
      fd.append("file", backupFile);
      fd.append("confirm", "true");
      const res = await fetch("/api/backup/import", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBackupErr(data.error ?? "Wiederherstellen fehlgeschlagen.");
        return;
      }
      setBackupMsg(
        "Profil wiederhergestellt. Mappe ggf. erneut veröffentlichen und Druckkarten neu erzeugen.",
      );
      setBackupPreview(null);
      setBackupFile(null);
    } catch {
      setBackupErr("Wiederherstellen fehlgeschlagen.");
    } finally {
      setBusyBackupImport(false);
    }
  }

  return (
    <div className="space-y-[var(--s-6)]">
      <PageHeader
        eyebrow="Konto"
        title="Einstellungen"
        tip="Konto, Passwort, öffentliche Basis-URL, Link-Migration und Sitzungen."
        description="Anzeigename, E-Mail, Passwort und die globale Basis-URL für Mappe- und QR-Links."
        action={
          <Button type="button" variant="secondary" onClick={() => setHelpOpen(true)}>
            Bedienungsanleitung
          </Button>
        }
      />

      {loadErr ? (
        <p className="text-sm text-danger" role="alert">
          {loadErr}
        </p>
      ) : null}

      {helpOpen ? (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-center bg-bg/80 p-4 backdrop-blur-sm sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="help-dialog-title"
          onClick={() => setHelpOpen(false)}
        >
          <div
            className="flex max-h-[min(88vh,720px)] w-full max-w-2xl flex-col rounded-[var(--r-lg)] border border-border bg-surface shadow-[var(--shadow-2)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
              <div>
                <h2
                  id="help-dialog-title"
                  className="font-display text-xl font-semibold text-text"
                >
                  Bedienungsanleitung
                </h2>
                <p className="mt-1 text-sm text-muted">
                  Ablauf von Profil bis Analytics. Überall sonst: kleines „?“ für Feldhilfe.
                </p>
              </div>
              <button
                type="button"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border text-muted transition hover:border-accent hover:text-text"
                aria-label="Schließen"
                onClick={() => setHelpOpen(false)}
              >
                ✕
              </button>
            </div>
            <div className="space-y-6 overflow-y-auto px-5 py-4 text-sm leading-relaxed text-muted">
              <section className="space-y-2">
                <h3 className="text-base font-semibold text-text">Empfohlener Ablauf</h3>
                <ol className="list-decimal space-y-1.5 pl-5">
                  <li>
                    <Link
                      href="/app/profil"
                      className="font-medium text-accent underline-offset-2 hover:underline"
                      onClick={() => setHelpOpen(false)}
                    >
                      Profil
                    </Link>{" "}
                    ausfüllen (Stammdaten, Foto, Video, Skills, Referenzen, Werdegang).
                  </li>
                  <li>
                    Unter{" "}
                    <Link
                      href="/app/mappe/veroeffentlichen"
                      className="font-medium text-accent underline-offset-2 hover:underline"
                      onClick={() => setHelpOpen(false)}
                    >
                      Mappe → Veröffentlichen
                    </Link>{" "}
                    Layout, Abschnitte und PDFs wählen und veröffentlichen — Sie erhalten einen geheimen Live-Link.
                  </li>
                  <li>
                    Unter{" "}
                    <Link
                      href="/app/kurzinfos"
                      className="font-medium text-accent underline-offset-2 hover:underline"
                      onClick={() => setHelpOpen(false)}
                    >
                      Druckkarten
                    </Link>{" "}
                    eine Serie erzeugen (Format, Menge, QR-Design). Jede Karte bekommt einen eigenen QR.
                  </li>
                  <li>
                    In der{" "}
                    <Link
                      href="/app/qr"
                      className="font-medium text-accent underline-offset-2 hover:underline"
                      onClick={() => setHelpOpen(false)}
                    >
                      QR-Verwaltung
                    </Link>{" "}
                    Empfänger und Notizen pflegen, Codes pausieren wenn nötig.
                  </li>
                  <li>
                    Unter{" "}
                    <Link
                      href="/app/analytics"
                      className="font-medium text-accent underline-offset-2 hover:underline"
                      onClick={() => setHelpOpen(false)}
                    >
                      Analytics
                    </Link>{" "}
                    Scans, Verweildauer und PDF-Aufrufe auswerten.
                  </li>
                </ol>
              </section>

              <section className="space-y-2">
                <h3 className="text-base font-semibold text-text">Übersicht</h3>
                <p>
                  Dashboard mit Live-Link (falls veröffentlicht), Kennzahlen und Checkliste. Ausgangspunkt nach dem
                  Login.
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="text-base font-semibold text-text">Profil</h3>
                <p>
                  Basis für Mappe und Druckkarten: Name, Kontakt, Headline, Kurzbio (Mappe), Mini-Bio (Druckkarten),
                  Skills, Foto, optional Video. Referenzen und Werdegang erscheinen in der Mappe; „Schwerpunkt“ und
                  „höchster Abschluss“ steuern Hervorhebung und Druckkarten-Fakten. Nach Änderungen Mappe erneut
                  veröffentlichen bzw. Druckkarten-Serie neu erzeugen, damit Inhalte aktuell sind.
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="text-base font-semibold text-text">Mappe</h3>
                <p>
                  Die öffentliche Bewerbungsmappe ist ein Snapshot unter einer Token-URL (ohne Extra-Passwort). Unter
                  „Veröffentlichen“ wählen Sie Layout, sichtbare Abschnitte und PDF-Unterlagen. „Mappe aktualisieren“
                  behält denselben Link und alle gedruckten QR-Codes. „Neuen Link erzeugen“ macht alte URLs und
                  gedruckte QR ungültig. Video erscheint als CRT-Thumbnail oben rechts (Hover vergrößert, Start spielt
                  ab).
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="text-base font-semibold text-text">Druckkarten</h3>
                <p>
                  Voraussetzung: Mappe ist veröffentlicht. Inhalt kommt aus dem Profil. Wählen Sie Format
                  (Visitenkarte, A6, A5), Druckausgabe (A4-Sammelbogen oder Einzelseiten) und Exemplarzahl (1–25).
                  Jedes Exemplar erhält einen eigenen QR auf die Mappe. PDF inkl. Verteilblatt herunterladen und
                  ausdrucken. QR-Farben und Logo stellen Sie im QR-Designer der Serie ein.
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="text-base font-semibold text-text">QR-Verwaltung</h3>
                <p>
                  Alle Exemplare aus Druckkarten-Serien: Empfängername und Notiz eintragen, nach Code/Firma filtern,
                  Codes pausieren (keine neuen Scans) oder wieder aktivieren. Hilft, wer welche Karte erhalten hat.
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="text-base font-semibold text-text">Analytics</h3>
                <p>
                  Misst QR-Scans (/q/…), Mappe-Besuche mit Verweildauer und PDF-Ansehen/Downloads — ohne
                  Werbe-Cookies. Auswertung nach Exemplar/Empfänger, Dokument und Gerätetyp.
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="text-base font-semibold text-text">Einstellungen</h3>
                <ul className="list-disc space-y-1.5 pl-5">
                  <li>
                    <span className="font-medium text-text">Konto:</span> Login-E-Mail und Anzeigename.
                  </li>
                  <li>
                    <span className="font-medium text-text">Passwort:</span> mindestens 12 Zeichen; aktuelles
                    Passwort erforderlich.
                  </li>
                  <li>
                    <span className="font-medium text-text">Basis-URL:</span> öffentliche Domain vor jedem /m/- und
                    /q/-Link
                    {isAdmin
                      ? " (nur Admins speichern; leer = Fallback APP_URL/Server)."
                      : " (nur lesbar; nur Admins ändern)."}
                  </li>
                  {isAdmin ? (
                    <li>
                      <span className="font-medium text-text">Links kürzen:</span> einmalige Admin-Migration
                      langer Mappe-Tokens. Alte lange URLs und gedruckte QR danach ungültig — Serien neu erzeugen.
                    </li>
                  ) : null}
                  <li>
                    <span className="font-medium text-text">Onboarding:</span> geführte Einführung erneut starten.
                  </li>
                  <li>
                    <span className="font-medium text-text">Backup:</span> Profil inkl. Medien herunterladen oder
                    wiederherstellen (Mappe danach ggf. neu veröffentlichen).
                  </li>
                  <li>
                    <span className="font-medium text-text">Sitzung:</span> Abmelden = dieses Gerät; überall
                    abmelden = alle Logins beenden.
                  </li>
                </ul>
              </section>

              <section className="space-y-2">
                <h3 className="text-base font-semibold text-text">Hinweise</h3>
                <ul className="list-disc space-y-1.5 pl-5">
                  <li>
                    Kleine „?“-Icons erklären einzelne Felder und Karten — Maus darüber oder Tippen/Fokus.
                  </li>
                  <li>
                    Der Mappe-Link ist geheim; teilen Sie ihn nur gezielt. QR-Codes auf Druckkarten führen dorthin.
                  </li>
                  <li>
                    Profiländerungen wirken in der Live-Mappe erst nach erneutem Veröffentlichen; auf Druckkarten
                    erst nach neuer Serie.
                  </li>
                </ul>
              </section>
            </div>
            <div className="border-t border-border px-5 py-3">
              <Button type="button" variant="secondary" onClick={() => setHelpOpen(false)}>
                Schließen
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      <Card
        title="Onboarding"
        tip="Geführte Einführung in fünf Schritten. Erneut anzeigen setzt den Status zurück."
        description={
          onboardingCompleted === null
            ? "Status wird geladen…"
            : onboardingCompleted
              ? "Einführung abgeschlossen."
              : "Einführung noch offen — Dialog erscheint im Portal."
        }
      >
        {onboardingErr ? (
          <p className="mb-3 text-sm text-danger" role="alert">
            {onboardingErr}
          </p>
        ) : null}
        {onboardingMsg ? <p className="mb-3 text-sm text-success">{onboardingMsg}</p> : null}
        <Button
          type="button"
          variant="secondary"
          disabled={busyOnboarding}
          onClick={() => void resetOnboarding()}
        >
          {busyOnboarding ? "…" : "Onboarding erneut zeigen"}
        </Button>
      </Card>

      <Card
        title="Backup"
        tip="ZIP mit Stammdaten, Werdegang, Referenzen, Foto/Video und PDFs — ohne Mappe-Token und Analytics."
        description="Komplettes Profil sichern oder wiederherstellen. Wiederherstellen überschreibt die aktuellen Profildaten."
      >
        {backupErr ? (
          <p className="mb-3 text-sm text-danger" role="alert">
            {backupErr}
          </p>
        ) : null}
        {backupMsg ? <p className="mb-3 text-sm text-success">{backupMsg}</p> : null}
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            disabled={busyBackupExport}
            onClick={() => void downloadBackup()}
          >
            {busyBackupExport ? "…" : "Backup herunterladen"}
          </Button>
          <label className="inline-flex h-11 cursor-pointer items-center rounded-full border border-border px-5 text-sm font-semibold text-text transition hover:border-accent">
            {busyBackupImport && !backupPreview ? "Prüft…" : "Backup laden"}
            <input
              type="file"
              accept=".zip,application/zip"
              className="hidden"
              disabled={busyBackupImport}
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null;
                e.target.value = "";
                if (f) void previewBackup(f);
              }}
            />
          </label>
        </div>

        {backupPreview ? (
          <div className="mt-4 space-y-3 rounded-[var(--r-md)] border border-border bg-surface-2 p-4 text-sm">
            <p className="font-medium text-text">Vorschau — überschreibt das aktuelle Profil</p>
            <ul className="list-disc space-y-1 pl-5 text-muted">
              <li>{backupPreview.careers} Werdegang-Einträge</li>
              <li>{backupPreview.references} Referenzen</li>
              <li>{backupPreview.documents} PDF-Unterlagen</li>
              <li>
                Medien: Foto {backupPreview.has_photo ? "ja" : "nein"}, Video{" "}
                {backupPreview.has_video ? "ja" : "nein"}, QR-Logo{" "}
                {backupPreview.has_qr_logo ? "ja" : "nein"}
              </li>
              {backupPreview.exported_at ? (
                <li>
                  Exportiert:{" "}
                  {new Date(backupPreview.exported_at).toLocaleString("de-DE", {
                    dateStyle: "short",
                    timeStyle: "short",
                  })}
                </li>
              ) : null}
            </ul>
            {backupPreview.warnings.length ? (
              <ul className="list-disc space-y-1 pl-5 text-xs text-danger">
                {backupPreview.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            ) : null}
            <p className="text-xs text-muted">
              Live-Mappe und Druckkarten bleiben unverändert. Nach dem Import ggf. neu veröffentlichen bzw. Serien
              neu erzeugen.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                disabled={busyBackupImport}
                onClick={() => void confirmBackupImport()}
              >
                {busyBackupImport ? "…" : "Wiederherstellen"}
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={busyBackupImport}
                onClick={() => {
                  setBackupPreview(null);
                  setBackupFile(null);
                }}
              >
                Abbrechen
              </Button>
            </div>
          </div>
        ) : null}
      </Card>

      <Card
        title="Konto"
        tip="Login-E-Mail und Anzeigename in der App."
        description="E-Mail und Anzeigename für Ihr Konto."
      >
        <form onSubmit={(e) => void saveAccount(e)} className="max-w-lg space-y-3">
          {accountErr ? (
            <p className="text-sm text-danger" role="alert">
              {accountErr}
            </p>
          ) : null}
          {accountMsg ? <p className="text-sm text-success">{accountMsg}</p> : null}
          <Input
            label="E-Mail"
            tip="Login-Adresse. Bei Änderung ggf. erneute Bestätigung nötig (wenn Registrierung/Verify aktiv ist)."
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
          />
          <Input
            label="Anzeigename"
            tip="Name, der in der App und in der Sitzung angezeigt wird."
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
        tip="Mindestens 12 Zeichen. Andere Geräte bleiben eingeloggt, bis überall abgemeldet wird."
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
            tip="Zur Bestätigung, dass Sie das Konto besitzen."
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            autoComplete="current-password"
          />
          <Input
            label="Neues Passwort"
            tip="Mindestens 12 Zeichen. Nach dem Speichern bleiben andere Sitzungen aktiv, bis Sie überall abmelden."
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
            tip="Muss exakt mit dem neuen Passwort übereinstimmen."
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
        tip="Origin vor jedem /m/ und /q/-Link. Leer = Fallback APP_URL oder Server."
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
              tip="Nur Origin ohne Pfad, z. B. https://mappe.example.com — steckt in jedem QR und Mappe-Link."
              placeholder="https://mappe.example.com"
              value={publicBaseUrl}
              onChange={(e) => setPublicBaseUrl(e.target.value)}
            />
            <p className="text-xs text-muted">
              <LabelWithTip tip="Aktuell verwendete Origin (DB → APP_URL → Server). So erscheinen neue Links.">
                Wirksam jetzt:
              </LabelWithTip>{" "}
              <span className="text-text">{effectiveBaseUrl || "—"}</span>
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
              tip="Nur Admins können die öffentliche Domain ändern."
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
          tip="Einmalige Admin-Migration. Alte lange Mappe-URLs und gedruckte QR danach ungültig."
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
              <LabelWithTip tip="QR-Codes auf Druckkarten speichern den Token dauerhaft. Nach der Migration müssen Serien neu erzeugt und ggf. neu gedruckt werden.">
                Wichtig:
              </LabelWithTip>{" "}
              Gedruckte QR-Codes und alte lange Mappe-URLs werden ungültig. Druckkarten-Serien danach neu
              erzeugen.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="danger"
                disabled={busyMigrate}
                onClick={() => void migrateLinks()}
              >
                {busyMigrate ? "…" : "Links kürzen"}
              </Button>
              <Tooltip text="Admin-Aktion: kürzt aktive /m/-Tokens. QR-/q/-Links werden erst beim Neu-Erzeugen der Druckkarten kurz." />
            </div>
          </div>
        </Card>
      ) : null}

      <Card
        title="Sitzung"
        tip="Abmelden = dieses Gerät. Überall abmelden = alle Logins invalidieren."
        description="Dieses Gerät oder alle Sitzungen beenden."
      >
        <div className="flex flex-wrap items-center gap-3">
          {sessionErr ? (
            <p className="w-full text-sm text-danger" role="alert">
              {sessionErr}
            </p>
          ) : null}
          <Button type="button" variant="secondary" onClick={() => void logout()}>
            Abmelden
          </Button>
          <Tooltip text="Beendet nur die Sitzung in diesem Browser." />
          <Button
            type="button"
            variant="danger"
            disabled={busyLogoutAll}
            onClick={() => void logoutAll()}
          >
            {busyLogoutAll ? "…" : "Überall abmelden"}
          </Button>
          <Tooltip text="Invalidiert alle Logins auf allen Geräten. Sie werden hier zur Login-Seite weitergeleitet." />
        </div>
      </Card>
    </div>
  );
}
