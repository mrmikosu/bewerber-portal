"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button, LabelWithTip } from "@/components/ui";
import {
  CORNER_DOT_TYPES,
  CORNER_SQUARE_TYPES,
  DEFAULT_QR_STYLE,
  DOT_TYPES,
  getQrContrastWarning,
  isHexColor,
  type QrStyle,
} from "@/lib/qr-style";

type Props = {
  value: QrStyle;
  onChange: (next: QrStyle) => void;
  hasPhoto?: boolean;
  hasQrLogo?: boolean;
  onUploadLogo?: (file: File) => Promise<boolean>;
  onDeleteLogo?: () => Promise<void>;
  onSave?: () => Promise<void>;
  saveLabel?: string;
  showSave?: boolean;
  busy?: boolean;
};

const DOT_LABELS: Record<(typeof DOT_TYPES)[number], string> = {
  square: "Eckig",
  rounded: "Abgerundet",
  dot: "Punkte",
  classy: "Elegant",
  "extra-rounded": "Sehr rund",
};

const CORNER_LABELS: Record<string, string> = {
  square: "Eckig",
  "extra-rounded": "Abgerundet",
  dot: "Rund",
  classy: "Elegant",
};

function Chip({
  active,
  disabled,
  onClick,
  children,
}: {
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`h-9 rounded-[var(--r-sm)] border px-2.5 text-xs transition disabled:opacity-40 ${
        active
          ? "border-accent bg-accent/15 text-text"
          : "border-border text-muted hover:border-accent hover:text-text"
      }`}
    >
      {children}
    </button>
  );
}

function Section({
  title,
  tip,
  children,
}: {
  title: string;
  tip?: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3 border-t border-border pt-4 first:border-t-0 first:pt-0">
      <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-muted">
        {tip ? <LabelWithTip tip={tip}>{title}</LabelWithTip> : title}
      </h3>
      {children}
    </section>
  );
}

function ColorField({
  label,
  color,
  draft,
  setDraft,
  onColor,
}: {
  label: string;
  color: string;
  draft: string;
  setDraft: (v: string) => void;
  onColor: (hex: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="label-meta">{label}</span>
      <span className="flex h-10 items-center gap-2 rounded-[var(--r-sm)] border border-border bg-surface-2 px-2">
        <input
          type="color"
          value={color}
          onChange={(e) => onColor(e.target.value)}
          aria-label={`${label} wählen`}
          className="h-7 w-8 shrink-0 cursor-pointer rounded border border-border bg-transparent"
        />
        <input
          type="text"
          value={draft}
          onChange={(e) => {
            const v = e.target.value.trim();
            setDraft(v);
            if (isHexColor(v)) onColor(v);
          }}
          onBlur={() => setDraft(color)}
          aria-label={`${label} Hex`}
          className="w-full min-w-0 bg-transparent font-mono text-xs text-text outline-none"
        />
      </span>
    </label>
  );
}

export function QrStyleEditor({
  value,
  onChange,
  hasPhoto,
  hasQrLogo,
  onUploadLogo,
  onDeleteLogo,
  onSave,
  saveLabel = "Design speichern",
  showSave = true,
  busy,
}: Props) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [fgDraft, setFgDraft] = useState(value.fg);
  const [bgDraft, setBgDraft] = useState(value.bg);
  const [gradDraft, setGradDraft] = useState(value.gradientTo);
  const lastUrlRef = useRef<string | null>(null);

  useEffect(() => setFgDraft(value.fg), [value.fg]);
  useEffect(() => setBgDraft(value.bg), [value.bg]);
  useEffect(() => setGradDraft(value.gradientTo), [value.gradientTo]);

  const contrastWarning = getQrContrastWarning(value);

  useEffect(() => {
    let cancelled = false;
    setPreviewBusy(true);
    setPreviewError(null);
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const res = await fetch("/api/qr/style/preview", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ style: value }),
          });
          if (cancelled) return;
          if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            setPreviewError(data.error ?? "Vorschau fehlgeschlagen");
            setPreviewBusy(false);
            return;
          }
          const blob = await res.blob();
          if (cancelled) return;
          const objectUrl = URL.createObjectURL(blob);
          if (lastUrlRef.current) URL.revokeObjectURL(lastUrlRef.current);
          lastUrlRef.current = objectUrl;
          setPreviewUrl(objectUrl);
          setPreviewBusy(false);
        } catch {
          if (!cancelled) {
            setPreviewError("Vorschau nicht erreichbar");
            setPreviewBusy(false);
          }
        }
      })();
    }, 280);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [value]);

  useEffect(() => {
    return () => {
      if (lastUrlRef.current) {
        URL.revokeObjectURL(lastUrlRef.current);
        lastUrlRef.current = null;
      }
    };
  }, []);

  function patch(partial: Partial<QrStyle>) {
    onChange({ ...value, ...partial });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_200px] lg:items-start">
      <div className="space-y-0">
        <Section
          title="Farben"
          tip="Ausreichend Kontrast halten — sonst scannen Smartphones den Code schlechter."
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <ColorField
              label="Vordergrund"
              color={value.fg}
              draft={fgDraft}
              setDraft={setFgDraft}
              onColor={(hex) => patch({ fg: hex })}
            />
            <ColorField
              label="Hintergrund"
              color={value.bg}
              draft={bgDraft}
              setDraft={setBgDraft}
              onColor={(hex) => patch({ bg: hex })}
            />
          </div>
          <div className="flex flex-wrap items-center gap-3 rounded-[var(--r-sm)] border border-border bg-surface-2 px-3 py-2.5">
            <label className="flex items-center gap-2 text-sm text-text">
              <input
                type="checkbox"
                checked={value.useGradient}
                onChange={(e) => patch({ useGradient: e.target.checked })}
                className="h-4 w-4 accent-[var(--accent)]"
                aria-label="Farbverlauf aktivieren"
              />
              Verlauf
            </label>
            {value.useGradient ? (
              <span className="ml-auto flex items-center gap-2">
                <input
                  type="color"
                  value={value.gradientTo}
                  onChange={(e) => patch({ gradientTo: e.target.value })}
                  className="h-7 w-8 cursor-pointer rounded border border-border bg-transparent"
                  aria-label="Verlaufsziel wählen"
                />
                <input
                  type="text"
                  value={gradDraft}
                  onChange={(e) => {
                    const v = e.target.value.trim();
                    setGradDraft(v);
                    if (isHexColor(v)) patch({ gradientTo: v });
                  }}
                  onBlur={() => setGradDraft(value.gradientTo)}
                  aria-label="Verlaufsziel Hex"
                  className="w-20 bg-transparent font-mono text-xs text-text outline-none"
                />
              </span>
            ) : (
              <span className="ml-auto text-xs text-muted">optional</span>
            )}
          </div>
          {contrastWarning ? (
            <p className="text-sm text-danger" role="status">
              {contrastWarning}
            </p>
          ) : null}
        </Section>

        <Section
          title="Formen"
          tip="Module und Augen-Stil. Extreme Formen können die Scanbarkeit mindern."
        >
          <div className="space-y-3">
            <div>
              <p className="mb-1.5 text-xs text-muted">Module</p>
              <div className="flex flex-wrap gap-1.5">
                {DOT_TYPES.map((id) => (
                  <Chip
                    key={id}
                    active={value.dotsType === id}
                    onClick={() => patch({ dotsType: id })}
                  >
                    {DOT_LABELS[id]}
                  </Chip>
                ))}
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <p className="mb-1.5 text-xs text-muted">Augen-Rahmen</p>
                <div className="flex flex-wrap gap-1.5">
                  {CORNER_SQUARE_TYPES.map((id) => (
                    <Chip
                      key={id}
                      active={value.cornersSquareType === id}
                      onClick={() => patch({ cornersSquareType: id })}
                    >
                      {CORNER_LABELS[id] ?? id}
                    </Chip>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-1.5 text-xs text-muted">Augen-Mitte</p>
                <div className="flex flex-wrap gap-1.5">
                  {CORNER_DOT_TYPES.map((id) => (
                    <Chip
                      key={id}
                      active={value.cornersDotType === id}
                      onClick={() => patch({ cornersDotType: id })}
                    >
                      {CORNER_LABELS[id] ?? id}
                    </Chip>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </Section>

        <Section
          title="Logo"
          tip="Kleines Zentrum-Logo. Foto aus dem Profil oder eigener Upload."
        >
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ["none", "Keins"],
                ["photo", "Profilfoto"],
                ["upload", "Upload"],
              ] as const
            ).map(([id, label]) => (
              <Chip
                key={id}
                active={value.logoSource === id}
                disabled={
                  (id === "photo" && !hasPhoto) ||
                  (id === "upload" && !hasQrLogo && !onUploadLogo)
                }
                onClick={() => patch({ logoSource: id })}
              >
                {label}
              </Chip>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onUploadLogo ? (
              <label className="inline-flex h-9 cursor-pointer items-center rounded-[var(--r-sm)] border border-border px-3 text-xs text-muted transition hover:border-accent hover:text-text">
                Datei wählen
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (!f) return;
                    void onUploadLogo(f).then((ok) => {
                      if (ok) patch({ logoSource: "upload" });
                    });
                  }}
                />
              </label>
            ) : null}
            {hasQrLogo && onDeleteLogo ? (
              <button
                type="button"
                className="h-9 rounded-[var(--r-sm)] border border-border px-3 text-xs text-muted transition hover:border-danger hover:text-danger"
                onClick={() => {
                  void onDeleteLogo().then(() => {
                    if (value.logoSource === "upload") patch({ logoSource: "none" });
                  });
                }}
              >
                Entfernen
              </button>
            ) : null}
            {value.logoSource !== "none" ? (
              <label className="flex min-w-[160px] flex-1 items-center gap-2 text-xs text-muted">
                <span className="shrink-0 w-14">
                  {Math.round(value.logoSize * 100)}%
                </span>
                <input
                  type="range"
                  min={12}
                  max={28}
                  value={Math.round(value.logoSize * 100)}
                  onChange={(e) =>
                    patch({ logoSize: Number(e.target.value) / 100 })
                  }
                  className="w-full"
                  aria-label="Logo-Größe"
                />
              </label>
            ) : null}
          </div>
        </Section>

        <div className="flex flex-wrap gap-2 border-t border-border pt-4">
          {showSave && onSave ? (
            <Button type="button" disabled={busy} onClick={() => void onSave()}>
              {busy ? "Speichert…" : saveLabel}
            </Button>
          ) : null}
          <Button
            type="button"
            variant="secondary"
            disabled={busy}
            onClick={() => onChange({ ...DEFAULT_QR_STYLE })}
          >
            Zurücksetzen
          </Button>
        </div>
      </div>

      <aside className="lg:sticky lg:top-24">
        <div className="rounded-[var(--r-md)] border border-border bg-surface-2 p-3">
          <p className="label-meta mb-2 text-center">Vorschau</p>
          <div className="mx-auto flex aspect-square w-full max-w-[176px] items-center justify-center overflow-hidden rounded-[var(--r-sm)] border border-border bg-white">
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt="QR-Vorschau"
                className={`h-full w-full object-contain ${previewBusy ? "opacity-60" : ""}`}
              />
            ) : (
              <span className="text-xs text-muted">
                {previewBusy ? "…" : "—"}
              </span>
            )}
          </div>
          {previewError ? (
            <p className="mt-2 text-center text-xs text-danger" role="alert">
              {previewError}
            </p>
          ) : null}
        </div>
      </aside>
    </div>
  );
}
