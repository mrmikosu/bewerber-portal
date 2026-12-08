"use client";

import {
  useEffect,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
} from "react";

export function PageHeader({
  eyebrow,
  title,
  description,
  tip,
  action,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  tip?: string;
  action?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="space-y-1">
        <p className="label-meta text-accent">{eyebrow}</p>
        <h1 className="font-display inline-flex flex-wrap items-center gap-2 text-[length:var(--fs-h2)] font-semibold tracking-tight text-text">
          {title}
          {tip ? <Tooltip text={tip} /> : null}
        </h1>
        {description ? (
          <p className="prose-measure text-sm text-muted">{description}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </header>
  );
}

export function Card({
  title,
  description,
  tip,
  children,
  className = "",
  id,
}: {
  title?: string;
  description?: string;
  tip?: string;
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section
      id={id}
      className={`rounded-[var(--r-lg)] border border-border bg-surface p-[var(--s-4)] shadow-[var(--shadow-1)] ${className}`}
    >
      {title ? (
        <h2 className="font-display inline-flex flex-wrap items-center gap-2 text-[length:var(--fs-h3)] text-text">
          {title}
          {tip ? <Tooltip text={tip} /> : null}
        </h2>
      ) : tip ? (
        <div className="mb-2 flex justify-end">
          <Tooltip text={tip} />
        </div>
      ) : null}
      {description ? (
        <p className="prose-measure mt-1 text-[length:var(--fs-sm)] text-muted">{description}</p>
      ) : null}
      <div className={title ? "mt-[var(--s-4)]" : ""}>{children}</div>
    </section>
  );
}

export function Button({
  className = "",
  variant = "primary",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "danger";
}) {
  const styles =
    variant === "primary"
      ? "bg-accent text-on-accent hover:brightness-110"
      : variant === "danger"
        ? "border border-danger/40 bg-danger/10 text-danger hover:bg-danger/20"
        : "border border-border bg-transparent text-text hover:border-accent";
  return (
    <button
      className={`inline-flex h-11 min-h-11 min-w-11 items-center justify-center rounded-full px-5 text-[length:var(--fs-sm)] font-semibold transition-[transform,background-color,border-color,filter] duration-150 ease-[var(--ease)] hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-focus disabled:pointer-events-none disabled:opacity-50 ${styles} ${className}`}
      {...props}
    />
  );
}

export function Input({
  label,
  className = "",
  error,
  hint,
  tip,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
  hint?: string;
  tip?: string;
}) {
  return (
    <label className="flex w-full flex-col gap-1.5">
      <span className="label-meta inline-flex items-center gap-1.5">
        {label}
        {tip ? <Tooltip text={tip} /> : null}
      </span>
      <input
        className={`h-11 rounded-[var(--r-md)] border border-border bg-surface-2 px-3 text-[length:var(--fs-sm)] text-text outline-none transition-[border-color] duration-150 ease-[var(--ease)] focus:border-accent disabled:opacity-50 ${error ? "border-danger" : ""} ${className}`}
        aria-invalid={error ? true : undefined}
        {...props}
      />
      {error ? (
        <span className="text-[length:var(--fs-xs)] text-danger">{error}</span>
      ) : hint ? (
        <span className="text-[length:var(--fs-xs)] text-muted">{hint}</span>
      ) : null}
    </label>
  );
}

export function Textarea({
  label,
  className = "",
  error,
  hint,
  tip,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string;
  error?: string;
  hint?: string;
  tip?: string;
}) {
  return (
    <label className="flex w-full flex-col gap-1.5">
      <span className="label-meta inline-flex items-center gap-1.5">
        {label}
        {tip ? <Tooltip text={tip} /> : null}
      </span>
      <textarea
        className={`min-h-28 rounded-[var(--r-md)] border border-border bg-surface-2 px-3 py-2 text-[length:var(--fs-sm)] text-text outline-none transition-[border-color] duration-150 ease-[var(--ease)] focus:border-accent ${error ? "border-danger" : ""} ${className}`}
        aria-invalid={error ? true : undefined}
        {...props}
      />
      {error ? (
        <span className="text-[length:var(--fs-xs)] text-danger">{error}</span>
      ) : hint ? (
        <span className="text-[length:var(--fs-xs)] text-muted">{hint}</span>
      ) : null}
    </label>
  );
}

export function Chip({ children }: { children: ReactNode }) {
  return <span className="chip">{children}</span>;
}

/** Inline help tip: hover/focus shows explanation. */
export function Tooltip({
  text,
  label = "Hilfe",
}: {
  text: string;
  label?: string;
}) {
  return (
    <span className="group relative inline-flex align-middle">
      <span
        tabIndex={0}
        role="button"
        aria-label={label}
        className="inline-flex h-3.5 w-3.5 cursor-help items-center justify-center rounded-full border border-border bg-surface-2 text-[8px] font-bold leading-none text-muted transition-colors hover:border-accent hover:text-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        onClick={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") e.preventDefault();
        }}
      >
        ?
      </span>
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-[calc(100%+8px)] left-1/2 z-40 w-max max-w-[min(280px,70vw)] -translate-x-1/2 rounded-[var(--r-md)] border border-border bg-surface px-3 py-2 text-left text-[length:var(--fs-xs)] leading-snug text-text opacity-0 shadow-[var(--shadow-2)] transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100"
      >
        {text}
      </span>
    </span>
  );
}

export function LabelWithTip({
  children,
  tip,
}: {
  children: ReactNode;
  tip: string;
}) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span>{children}</span>
      <Tooltip text={tip} />
    </span>
  );
}

export function StatusBanner({
  tone = "info",
  message,
  onDismiss,
}: {
  tone?: "success" | "danger" | "info";
  message: string;
  onDismiss?: () => void;
}) {
  const cls =
    tone === "danger"
      ? "border-danger/40 bg-danger/10 text-danger"
      : tone === "success"
        ? "border-success/40 bg-success/10 text-success"
        : "border-border bg-surface-2 text-text";
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={`flex items-center justify-between gap-3 rounded-[var(--r-md)] border px-4 py-3 text-sm ${cls}`}
    >
      <span>{message}</span>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-current/25 text-xs opacity-80 hover:opacity-100"
          aria-label="Hinweis schließen"
        >
          ✕
        </button>
      ) : null}
    </div>
  );
}

export function Skeleton({ className = "h-24 w-full" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-[var(--r-md)] bg-surface-2 ${className}`}
    />
  );
}

export function CopyButton({
  value,
  label = "Kopieren",
  copiedLabel = "Kopiert ✓",
  variant = "secondary",
  className = "",
}: {
  value: string;
  label?: string;
  copiedLabel?: string;
  variant?: "primary" | "secondary";
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* fallback ignored */
    }
  }

  return (
    <Button
      type="button"
      variant={variant}
      onClick={() => void onCopy()}
      className={className}
    >
      {copied ? copiedLabel : label}
    </Button>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Bestätigen",
  cancelLabel = "Abbrechen",
  danger = false,
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !busy) onCancel();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="w-full max-w-md rounded-[var(--r-lg)] border border-border bg-surface p-6 shadow-[var(--shadow-2)]">
        <h2
          id="confirm-dialog-title"
          className="font-display text-lg font-semibold text-text"
        >
          {title}
        </h2>
        <p className="mt-2 text-sm text-muted">{message}</p>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <Button type="button" variant="secondary" disabled={busy} onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={danger ? "danger" : "primary"}
            disabled={busy}
            onClick={onConfirm}
          >
            {busy ? "…" : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
