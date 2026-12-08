"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui";

const STEPS = [
  {
    title: "Willkommen",
    body: "Dieses Portal führt Sie von Ihrem Profil über die öffentliche Mappe bis zu Druckkarten mit eigenen QR-Codes und Analytics.",
    href: null as string | null,
    linkLabel: null as string | null,
  },
  {
    title: "Profil",
    body: "Stammdaten, Foto, Video, Skills, Referenzen und Werdegang — die Grundlage für Mappe und Druckkarten.",
    href: "/app/profil",
    linkLabel: "Zum Profil",
  },
  {
    title: "Mappe veröffentlichen",
    body: "Layout und Abschnitte wählen, PDFs anhängen und veröffentlichen. Sie erhalten einen geheimen Live-Link für Recruiter.",
    href: "/app/mappe/veroeffentlichen",
    linkLabel: "Mappe bearbeiten",
  },
  {
    title: "Druckkarten & QR",
    body: "Druckfertige Karten mit individuellen QR-Codes erzeugen. Empfänger und Notizen pflegen Sie unter QR.",
    href: "/app/kurzinfos",
    linkLabel: "Druckkarten öffnen",
  },
  {
    title: "Analytics",
    body: "Scans, Verweildauer und PDF-Aufrufe auswerten — ohne Werbe-Cookies.",
    href: "/app/analytics",
    linkLabel: "Analytics öffnen",
  },
] as const;

type Props = {
  open: boolean;
  onCompleted: () => void;
};

export function OnboardingWizard({ open, onCompleted }: Props) {
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) setStep(0);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") e.preventDefault();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const finish = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/settings/onboarding", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ completed: true }),
      });
      if (!res.ok) throw new Error("Speichern fehlgeschlagen");
      onCompleted();
    } catch {
      setBusy(false);
    }
  }, [busy, onCompleted]);

  if (!open) return null;

  const current = STEPS[step];
  const last = step === STEPS.length - 1;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-bg/80 p-4 backdrop-blur-sm sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
    >
      <div className="w-full max-w-lg rounded-[var(--r-lg)] border border-border bg-surface p-6 shadow-[var(--shadow-2)]">
        <p className="label-meta mb-2">
          Einführung · Schritt {step + 1} von {STEPS.length}
        </p>
        <h2 id="onboarding-title" className="font-display text-2xl font-semibold text-text">
          {current.title}
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-muted">{current.body}</p>

        {current.href && current.linkLabel ? (
          <Link
            href={current.href}
            className="mt-4 inline-flex text-sm font-medium text-accent underline-offset-2 hover:underline"
          >
            {current.linkLabel} →
          </Link>
        ) : null}

        <div className="mt-8 flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            disabled={step === 0 || busy}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
          >
            Zurück
          </Button>
          {!last ? (
            <Button type="button" disabled={busy} onClick={() => setStep((s) => s + 1)}>
              Weiter
            </Button>
          ) : (
            <Button type="button" disabled={busy} onClick={() => void finish()}>
              {busy ? "…" : "Fertig"}
            </Button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => void finish()}
            className="ml-auto text-sm text-muted underline-offset-2 hover:text-text hover:underline disabled:opacity-50"
          >
            Überspringen
          </button>
        </div>
      </div>
    </div>
  );
}
