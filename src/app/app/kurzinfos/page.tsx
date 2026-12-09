"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Button,
  Card,
  ConfirmDialog,
  Input,
  LabelWithTip,
  PageHeader,
  Skeleton,
  StatusBanner,
} from "@/components/ui";
import { QrStyleEditor } from "@/components/QrStyleEditor";
import {
  KURZINFO_TEMPLATES,
  templatesForMode,
  type KurzinfoTemplateId,
  type PrintMode,
} from "@/lib/kurzinfo-templates";
import {
  MAX_KURZINFO_COPIES,
  PRINT_LAYOUT_LABELS,
  PRINT_SIZE_LABELS,
} from "@/lib/kurzinfo-content";
import { DEFAULT_QR_STYLE, type QrStyle } from "@/lib/qr-style";

type CardRow = {
  id: string;
  title: string;
  print_size: string;
  print_layout: string;
  print_mode: string;
  template_id: string;
  quantity: number;
  show_photo: boolean;
  qr_count: number;
  status: string;
  has_pdf: boolean;
};

type ProfilePreview = {
  title: string;
  degree?: string;
  subtitle?: string;
  quote?: string;
  bio?: string;
  facts?: string[];
  contact?: string;
  skills?: string[];
  body: string;
};

export default function KurzinfosPage() {
  const [loaded, setLoaded] = useState(false);
  const [items, setItems] = useState<CardRow[]>([]);
  const [preview, setPreview] = useState<ProfilePreview | null>(null);
  const [hasPublishedMappe, setHasPublishedMappe] = useState(true);
  const [printSize, setPrintSize] = useState("a6");
  const [printLayout, setPrintLayout] = useState<"a4_sheet" | "single_pages">("a4_sheet");
  const [printMode, setPrintMode] = useState<PrintMode>("color");
  const [templateId, setTemplateId] = useState<KurzinfoTemplateId>("color_editorial");
  const [quantity, setQuantity] = useState(5);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [qrStyle, setQrStyle] = useState<QrStyle>(DEFAULT_QR_STYLE);
  const [hasPhoto, setHasPhoto] = useState(false);
  const [showPhoto, setShowPhoto] = useState(true);
  const [hasQrLogo, setHasQrLogo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleteSeries, setDeleteSeries] = useState<CardRow | null>(null);
  const [regenSeries, setRegenSeries] = useState<CardRow | null>(null);
  const [pdfTruncated, setPdfTruncated] = useState(false);
  const [previewIsPng, setPreviewIsPng] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const lastPreviewUrlRef = useRef<string | null>(null);

  const modeTemplates = useMemo(() => templatesForMode(printMode), [printMode]);

  useEffect(() => {
    const first = modeTemplates[0];
    if (first && !modeTemplates.some((t) => t.id === templateId)) {
      setTemplateId(first.id);
    }
  }, [modeTemplates, templateId]);

  async function refresh(opts?: { keepStyle?: boolean; size?: string }) {
    const size = opts?.size ?? printSize;
    const res = await fetch(`/api/kurzinfos?print_size=${encodeURIComponent(size)}`);
    if (!res.ok) throw new Error("Laden fehlgeschlagen");
    const data = await res.json();
    setItems(data.items ?? []);
    setPreview(data.profile_preview ?? null);
    setHasPublishedMappe(Boolean(data.has_published_mappe));
    if (!opts?.keepStyle) {
      setQrStyle(data.profile_qr_style ?? DEFAULT_QR_STYLE);
    }
    setHasPhoto(Boolean(data.has_photo));
    setHasQrLogo(Boolean(data.has_qr_logo));
    setLoaded(true);
  }

  useEffect(() => {
    void refresh().catch(() => {
      setError("Laden fehlgeschlagen");
      setLoaded(true);
    });
    // Initial load only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!loaded) return;
    void refresh({ keepStyle: true, size: printSize }).catch(() => {
      /* ignore */
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [printSize]);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      void (async () => {
        try {
          setPreviewError(null);
          const preferPng =
            typeof window !== "undefined" &&
            window.matchMedia("(max-width: 720px)").matches;
          const res = await fetch("/api/kurzinfos/preview", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              print_size: printSize,
              print_mode: printMode,
              template_id: templateId,
              qr_style: qrStyle,
              show_photo: showPhoto,
              format: preferPng ? "png" : "pdf",
              // Dual-Preview vermeiden: keine eingebettete Live-Mappe neben der Karten-Vorschau
              suppress_own_preview: true,
            }),
          });
          if (cancelled) return;
          if (!res.ok) {
            const errBody = await res.json().catch(() => null);
            setPreviewError(
              (errBody && typeof errBody.error === "string" && errBody.error) ||
                `Vorschau fehlgeschlagen (${res.status})`,
            );
            setPreviewUrl(null);
            return;
          }
          setPdfTruncated(res.headers.get("x-pdf-truncated") === "1");
          setPreviewIsPng(
            preferPng || (res.headers.get("content-type") ?? "").includes("image/"),
          );
          const blob = await res.blob();
          if (cancelled) return;
          const nextUrl = URL.createObjectURL(blob);
          if (lastPreviewUrlRef.current) URL.revokeObjectURL(lastPreviewUrlRef.current);
          lastPreviewUrlRef.current = nextUrl;
          setPreviewUrl(nextUrl);
        } catch {
          if (!cancelled) {
            setPreviewError("Vorschau konnte nicht geladen werden.");
            setPreviewUrl(null);
          }
        }
      })();
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [printSize, printMode, templateId, qrStyle, showPhoto]);

  useEffect(() => {
    return () => {
      if (lastPreviewUrlRef.current) {
        URL.revokeObjectURL(lastPreviewUrlRef.current);
        lastPreviewUrlRef.current = null;
      }
    };
  }, []);

  async function onQrLogo(file: File): Promise<boolean> {
    setError(null);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("scope", "profile");
    const res = await fetch("/api/media/qr-logo", { method: "POST", body: fd });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? "Logo-Upload fehlgeschlagen");
      return false;
    }
    setHasQrLogo(true);
    setNotice("QR-Logo hochgeladen.");
    return true;
  }

  async function onDeleteLogo(): Promise<void> {
    setError(null);
    const res = await fetch("/api/media/qr-logo", { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? "Logo konnte nicht gelöscht werden");
      return;
    }
    setHasQrLogo(false);
    setNotice("QR-Logo entfernt.");
  }

  async function create(e: FormEvent) {
    e.preventDefault();
    if (!hasPublishedMappe) {
      setError("Bitte veröffentlichen Sie zuerst Ihre Bewerbungsmappe.");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    const res = await fetch("/api/kurzinfos", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        print_size: printSize,
        print_layout: printLayout,
        print_mode: printMode,
        template_id: templateId,
        quantity,
        qr_style: qrStyle,
        show_photo: showPhoto,
      }),
    });
    const created = await res.json().catch(() => ({}));
    if (!res.ok) {
      setBusy(false);
      setError(created.error ?? "Anlegen fehlgeschlagen");
      return;
    }
    const gen = await fetch(`/api/kurzinfos/${created.id}/generate`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        quantity,
        print_size: printSize,
        print_layout: printLayout,
        print_mode: printMode,
        template_id: templateId,
        qr_style: qrStyle,
        show_photo: showPhoto,
      }),
    });
    const genData = await gen.json().catch(() => ({}));
    setBusy(false);
    if (!gen.ok) {
      setError(genData.error ?? "Serie angelegt, Generierung fehlgeschlagen");
      await refresh();
      return;
    }
    setNotice(
      genData.truncated
        ? `Druck-PDF mit ${quantity} individuellen QR-Codes erstellt. Hinweis: Text wurde gekürzt (…); ggf. kürzer formulieren oder größeres Format wählen.`
        : `Druck-PDF mit ${quantity} individuellen QR-Codes erstellt.`,
    );
    await refresh();
  }

  async function confirmRegenerate() {
    if (!regenSeries) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    const res = await fetch(`/api/kurzinfos/${regenSeries.id}/generate`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        quantity: regenSeries.quantity,
        print_size: regenSeries.print_size,
        print_layout: regenSeries.print_layout,
        print_mode: regenSeries.print_mode,
        template_id: regenSeries.template_id,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    setRegenSeries(null);
    if (!res.ok) {
      setError(data.error ?? "Neu-Generierung fehlgeschlagen");
      return;
    }
    setNotice(
      data.truncated
        ? "Serie neu generiert. Hinweis: Text wurde gekürzt (…); ggf. kürzer formulieren oder größeres Format wählen."
        : "Serie neu generiert.",
    );
    await refresh();
  }

  async function confirmDeleteSeries() {
    if (!deleteSeries) return;
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/kurzinfos/${deleteSeries.id}`, {
      method: "DELETE",
    });
    setBusy(false);
    setDeleteSeries(null);
    if (!res.ok) {
      setError("Serie konnte nicht gelöscht werden");
      return;
    }
    setNotice("Druckkarten-Serie gelöscht.");
    await refresh();
  }

  function templateLabel(id: string) {
    return KURZINFO_TEMPLATES.find((t) => t.id === id)?.label ?? id;
  }

  function sizeLabel(id: string) {
    return PRINT_SIZE_LABELS[id] ?? id;
  }

  function layoutLabel(id: string) {
    return PRINT_LAYOUT_LABELS[id] ?? id;
  }

  function statusLabel(s: string) {
    return s === "ready" ? "Druckbereit" : "Entwurf";
  }

  if (!loaded) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-14 w-1/2" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Druck & QR"
        title="Druckkarten"
        tip="Jede Karte hat einen eigenen QR. Vor dem Erzeugen muss die Mappe veröffentlicht sein."
        description="Druckfertige Bewerbungskarten mit individuellen QR-Codes + A4-Verteilblatt zum Nachhalten."
      />

      {!hasPublishedMappe ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--r-md)] border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
          <span>
            Ihre Bewerbungsmappe ist noch nicht veröffentlicht. Zum Erzeugen von QR-Serien muss sie zuerst live sein.
          </span>
          <Link href="/app/mappe/veroeffentlichen">
            <Button type="button" variant="primary">
              Jetzt veröffentlichen
            </Button>
          </Link>
        </div>
      ) : null}

      {error ? (
        <StatusBanner tone="danger" message={error} onDismiss={() => setError(null)} />
      ) : null}
      {notice ? (
        <StatusBanner tone="success" message={notice} onDismiss={() => setNotice(null)} />
      ) : null}

      <Card
        title="Neue Druckkarten-Serie"
        tip="Format, Menge und QR-Style wählen. PDF inkl. Verteilblatt zum Ausdrucken."
        description="Inhalt stammt direkt aus Ihrem Profil. Wählen Sie Format (Visitenkarte, A6 oder A5), Druckbogen und QR-Design."
      >
        <form onSubmit={(e) => void create(e)} className="space-y-5">
          {preview ? (
            <div className="rounded-[var(--r-md)] border border-border bg-surface-2 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="label-meta">Profilinhalt</p>
                <Link
                  href="/app/profil"
                  className="text-xs text-accent underline-offset-2 hover:underline"
                >
                  Im Profil bearbeiten →
                </Link>
              </div>
              <p className="mt-1 font-display text-lg font-semibold">{preview.title}</p>
              {preview.degree ? (
                <p className="text-sm font-medium text-text">{preview.degree}</p>
              ) : null}
              {preview.subtitle ? (
                <p className="text-sm text-accent">{preview.subtitle}</p>
              ) : null}
              {preview.quote ? (
                <p className="mt-2 text-sm italic text-muted">„{preview.quote}“</p>
              ) : null}
              {preview.bio ? (
                <p className="prose-measure mt-2 text-sm text-muted">{preview.bio}</p>
              ) : null}
              {preview.facts?.length ? (
                <ul className="mt-3 space-y-1 text-sm text-text">
                  {preview.facts.map((f) => (
                    <li key={f}>• {f}</li>
                  ))}
                </ul>
              ) : null}
              {preview.skills?.length ? (
                <p className="mt-2 text-xs text-muted">{preview.skills.join(" · ")}</p>
              ) : null}
              {preview.contact ? (
                <p className="mt-2 text-xs text-muted">{preview.contact}</p>
              ) : null}
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="flex flex-col gap-1.5">
              <LabelWithTip tip="Kartenmaß. Visitenkarte am kompaktsten, A5 mit mehr Textplatz.">
                Format
              </LabelWithTip>
              <select
                className="h-11 rounded-[var(--r-md)] border border-border bg-surface-2 px-3 text-sm text-text outline-none focus:border-accent"
                value={printSize}
                onChange={(e) => setPrintSize(e.target.value)}
              >
                <option value="business_card">Visitenkarte (85×55 mm)</option>
                <option value="a6">DIN A6 (105×148 mm)</option>
                <option value="a5">DIN A5 (148×210 mm)</option>
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <LabelWithTip tip="Sammelbogen zum Selberdrucken oder Einzelseiten mit Beschnitt für die Druckerei.">
                Druckausgabe
              </LabelWithTip>
              <select
                className="h-11 rounded-[var(--r-md)] border border-border bg-surface-2 px-3 text-sm text-text outline-none focus:border-accent"
                value={printLayout}
                onChange={(e) =>
                  setPrintLayout(
                    e.target.value === "single_pages" ? "single_pages" : "a4_sheet",
                  )
                }
              >
                <option value="a4_sheet">A4-Sammelbogen (mit Schnittmarken)</option>
                <option value="single_pages">Einzelseiten (Druckerei + 3 mm Beschnitt)</option>
              </select>
            </label>

            <Input
              label={`Exemplare (1–${MAX_KURZINFO_COPIES})`}
              tip="Jedes Exemplar erhält einen eigenen QR-Code für Analytics."
              type="number"
              min={1}
              max={MAX_KURZINFO_COPIES}
              value={quantity}
              onChange={(e) =>
                setQuantity(
                  Math.min(
                    MAX_KURZINFO_COPIES,
                    Math.max(1, Number(e.target.value) || 1),
                  ),
                )
              }
            />
          </div>

          <p className="text-xs text-muted">
            {printLayout === "a4_sheet"
              ? printSize === "business_card"
                ? "A4-Sammelbogen: 8 Visitenkarten pro A4-Seite mit Schnittmarken + mehrseitiges Verteilblatt."
                : printSize === "a5"
                  ? "A4-Sammelbogen: 2 DIN-A5-Karten nebeneinander pro A4-Querblatt + mehrseitiges Verteilblatt."
                  : "A4-Sammelbogen: 4 DIN-A6-Karten pro A4-Seite mit Schnittlinien + mehrseitiges Verteilblatt."
              : "Druckerei-Modus: Jede Karte auf einer Einzelseite inkl. 3 mm Beschnitt & Schnittmarken + A4-Verteilblatt am Ende."}
          </p>

          <fieldset>
            <legend className="label-meta mb-2">Drucker</legend>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["color", "Farbdrucker"],
                  ["bw", "Schwarzweiß-Drucker"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPrintMode(id)}
                  className={`h-11 rounded-full border px-4 text-sm transition ${
                    printMode === id
                      ? "border-accent bg-accent/15 text-text"
                      : "border-border text-muted hover:border-accent hover:text-text"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="label-meta mb-2">
              Vorlage ({printMode === "bw" ? "5× SW" : "5× Farbe"})
            </legend>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {modeTemplates.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTemplateId(t.id)}
                  className={`rounded-[var(--r-md)] border p-3 text-left transition ${
                    templateId === t.id
                      ? "border-accent bg-surface-2"
                      : "border-border hover:border-accent"
                  }`}
                >
                  <p className="text-sm font-medium text-text">{t.label}</p>
                  <p className="mt-1 text-xs text-muted">{t.hint}</p>
                </button>
              ))}
            </div>
          </fieldset>

          {hasPhoto ? (
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={showPhoto}
                onChange={(e) => setShowPhoto(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              Foto zeigen
              <span className="text-xs text-muted">
                – jede Vorlage setzt Ihr Profilfoto im eigenen Stil
              </span>
            </label>
          ) : (
            <p className="text-xs text-muted">
              Mit einem Profilfoto bekommen die Vorlagen ein Porträt.{" "}
              <Link href="/app/profil" className="text-accent underline-offset-2 hover:underline">
                Foto im Profil hochladen
              </Link>
            </p>
          )}

          <div className="rounded-[var(--r-md)] border border-border p-4 sm:p-5">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="font-medium text-text">QR-Design</p>
                <p className="mt-0.5 text-xs text-muted">
                  Nur für diese Druckkarten-Serie
                </p>
              </div>
            </div>
            <QrStyleEditor
              value={qrStyle}
              onChange={setQrStyle}
              hasPhoto={hasPhoto}
              hasQrLogo={hasQrLogo}
              onUploadLogo={onQrLogo}
              onDeleteLogo={onDeleteLogo}
              showSave={false}
            />
          </div>

          {pdfTruncated ? (
            <StatusBanner
              tone="info"
              message="Vorschau: Text auf der Karte wurde gekürzt (…). Kürzen Sie Inhalt oder wählen Sie ein größeres Format."
            />
          ) : null}

          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="label-meta">Vorschau (1 Karte · {sizeLabel(printSize)})</p>
              {previewUrl ? (
                <a
                  href={previewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-accent underline-offset-2 hover:underline"
                >
                  {previewIsPng ? "Bild öffnen ↗" : "PDF-Vorschau öffnen ↗"}
                </a>
              ) : null}
            </div>
            {previewError ? (
              <StatusBanner tone="danger" message={previewError} />
            ) : null}
            {previewUrl ? (
              previewIsPng ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewUrl}
                  alt="Druckkarten-Vorschau"
                  className="mx-auto h-auto max-h-[420px] w-full max-w-sm rounded-[var(--r-md)] border border-border bg-surface-2 object-contain"
                />
              ) : (
                // No sandbox: browser PDF viewers break inside sandboxed iframes.
                <object
                  title="Druckkarten-Vorschau"
                  data={previewUrl}
                  type="application/pdf"
                  className="h-[420px] w-full rounded-[var(--r-md)] border border-border bg-surface-2"
                >
                  <iframe
                    title="Druckkarten-Vorschau"
                    src={previewUrl}
                    className="h-[420px] w-full rounded-[var(--r-md)] border border-border bg-surface-2"
                  />
                </object>
              )
            ) : previewError ? null : (
              <Skeleton className="h-[420px] w-full" />
            )}
          </div>

          <Button type="submit" disabled={busy || !hasPublishedMappe}>
            {busy ? "Erzeuge Serie…" : `Serie mit ${quantity} Exemplaren erzeugen`}
          </Button>
        </form>
      </Card>

      <Card
        title="Ihre Druckkarten-Serien"
        tip="PDFs erneut laden, Empfänger in der QR-Verwaltung pflegen, Serie neu erzeugen oder löschen."
      >
        <ul className="space-y-3">
          {items.map((c) => (
            <li
              key={c.id}
              className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3 last:border-b-0 last:pb-0"
            >
              <div>
                <p className="font-medium text-text">{c.title}</p>
                <p className="label-meta mt-1">
                  {sizeLabel(c.print_size)} · {layoutLabel(c.print_layout)} ·{" "}
                  {c.print_mode === "bw" ? "SW" : "Farbe"} ·{" "}
                  {templateLabel(c.template_id)}
                  {c.show_photo && hasPhoto ? " mit Foto" : ""} · {c.quantity} Ex. ·{" "}
                  {c.qr_count} QR ·{" "}
                  {statusLabel(c.status)}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {c.has_pdf ? (
                  <a
                    className="inline-flex h-11 items-center rounded-full bg-accent px-4 text-sm font-semibold text-on-accent transition hover:brightness-110"
                    href={`/api/kurzinfos/${c.id}/pdf?download=1`}
                  >
                    PDF herunterladen ↓
                  </a>
                ) : null}
                <Link
                  className="inline-flex h-11 items-center rounded-full border border-border px-4 text-sm font-semibold text-text transition hover:border-accent"
                  href={`/app/qr?serie=${c.id}`}
                >
                  QR verwalten ({c.qr_count})
                </Link>
                <Button
                  variant="secondary"
                  disabled={busy || !hasPublishedMappe}
                  onClick={() => setRegenSeries(c)}
                >
                  Neu generieren
                </Button>
                <Button
                  variant="danger"
                  disabled={busy}
                  onClick={() => setDeleteSeries(c)}
                >
                  Löschen
                </Button>
              </div>
            </li>
          ))}
          {items.length === 0 ? (
            <p className="text-sm text-muted">Noch keine Druckkarten-Serien angelegt.</p>
          ) : null}
        </ul>
      </Card>

      <ConfirmDialog
        open={Boolean(regenSeries)}
        title="Serie neu generieren?"
        message="Bisherige QR-Codes dieser Serie werden archiviert (Scan-Historie bleibt erhalten), Empfängernamen und Notizen entfallen. Bereits gedruckte Karten dieser Serie werden ungültig."
        confirmLabel="Neu generieren"
        danger
        busy={busy}
        onConfirm={() => void confirmRegenerate()}
        onCancel={() => setRegenSeries(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteSeries)}
        title="Druckkarten-Serie löschen?"
        message={`Die Serie „${deleteSeries?.title ?? ""}“ und das PDF werden entfernt. Zugehörige QR-Codes werden archiviert; die Scan-Historie bleibt erhalten.`}
        confirmLabel="Serie löschen"
        danger
        busy={busy}
        onConfirm={() => void confirmDeleteSeries()}
        onCancel={() => setDeleteSeries(null)}
      />
    </div>
  );
}
