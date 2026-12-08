import { type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from "react";

export function Card({
  title,
  description,
  children,
}: {
  title?: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-white/10 bg-panel/80 p-5 shadow-[0_20px_60px_rgba(0,0,0,.25)]">
      {title ? (
        <h2 className="font-[family-name:var(--font-source)] text-xl text-text">{title}</h2>
      ) : null}
      {description ? <p className="mt-1 text-sm text-muted">{description}</p> : null}
      <div className={title ? "mt-4" : ""}>{children}</div>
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
      ? "bg-accent text-ink hover:brightness-110"
      : variant === "danger"
        ? "bg-red-500/20 text-red-200 hover:bg-red-500/30"
        : "border border-white/10 bg-white/5 text-text hover:border-accent/40";
  return (
    <button
      className={`inline-flex h-10 items-center justify-center rounded-md px-4 text-sm font-medium disabled:opacity-50 ${styles} ${className}`}
      {...props}
    />
  );
}

export function Input({
  label,
  className = "",
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="flex w-full flex-col gap-1.5">
      <span className="text-xs font-medium uppercase tracking-[0.08em] text-muted">
        {label}
      </span>
      <input
        className={`h-10 rounded-md border border-white/10 bg-ink/60 px-3 text-sm text-text outline-none focus:border-accent/50 ${className}`}
        {...props}
      />
    </label>
  );
}

export function Textarea({
  label,
  className = "",
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  return (
    <label className="flex w-full flex-col gap-1.5">
      <span className="text-xs font-medium uppercase tracking-[0.08em] text-muted">
        {label}
      </span>
      <textarea
        className={`min-h-24 rounded-md border border-white/10 bg-ink/60 px-3 py-2 text-sm text-text outline-none focus:border-accent/50 ${className}`}
        {...props}
      />
    </label>
  );
}
