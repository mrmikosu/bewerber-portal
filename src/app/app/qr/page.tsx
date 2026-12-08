"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Button,
  Card,
  CopyButton,
  Input,
  PageHeader,
  Skeleton,
  StatusBanner,
  Textarea,
} from "@/components/ui";

type QrRow = {
  id: string;
  label: string;
  copy_code: string | null;
  copy_index: number | null;
  status: string;
  short_card_id: string | null;
  short_card_title: string | null;
  recipient_name: string | null;
  given_at: string | null;
  note: string | null;
  scan_count: number;
  created_at: string;
  has_svg: boolean;
};

type FilterMode = "all" | "assigned" | "free" | "paused";

function QrManageInner() {
  const search = useSearchParams();
  const serieFilter = search.get("serie");
  const [loaded, setLoaded] = useState(false);
  const [items, setItems] = useState<QrRow[]>([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterMode>("all");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<
    Record<string, { recipient_name: string; given_at: string; note: string }>
  >({});

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const res = await fetch("/api/qr");
        if (!res.ok) throw new Error("QR-Liste laden fehlgeschlagen");
        const data = await res.json();
        if (!active) return;
        const list: QrRow[] = data.items ?? [];
        setItems(list);
        const next: Record<string, { recipient_name: string; given_at: string; note: string }> = {};
        for (const q of list) {
          next[q.id] = {
            recipient_name: q.recipient_name ?? "",
            given_at: q.given_at ? q.given_at.slice(0, 10) : "",
            note: q.note ?? "",
          };
        }
        setDrafts(next);
      } catch (e) {
        if (active) setError(String((e as Error).message ?? e));
      } finally {
        if (active) setLoaded(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const visible = useMemo(() => {
    const qLower = query.trim().toLowerCase();
    return items.filter((q) => {
      if (serieFilter && q.short_card_id !== serieFilter) return false;
      if (filter === "assigned" && !q.recipient_name) return false;
      if (filter === "free" && (q.recipient_name || q.status !== "active")) return false;
      if (filter === "paused" && q.status !== "paused") return false;
      if (qLower) {
        const hay = [
          q.copy_code,
          q.recipient_name,
          q.note,
          q.short_card_title,
          q.label,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(qLower)) return false;
      }
      return true;
    });
  }, [items, serieFilter, filter, query]);

  const grouped = useMemo(() => {
    const map = new Map<string, { title: string; rows: QrRow[] }>();
    for (const q of visible) {
      const key = q.short_card_id ?? "__none__";
      const title = q.short_card_title ?? "Ohne Serie";
      const cur = map.get(key) ?? { title, rows: [] };
      cur.rows.push(q);
      map.set(key, cur);
    }
    return [...map.entries()];
  }, [visible]);

  function exportCsv() {
    const header = [
      "copy_code",
      "serie",
      "status",
      "recipient_name",
      "given_at",
      "note",
      "scan_count",
    ];
    const lines = [header.join(";")];
    for (const q of visible) {
      const cells = [
        q.copy_code ?? "",
        q.short_card_title ?? "",
        q.status,
        q.recipient_name ?? "",
        q.given_at ? q.given_at.slice(0, 10) : "",
        (q.note ?? "").replaceAll(";", ",").replaceAll("\n", " "),
        String(q.scan_count),
      ];
      lines.push(cells.map((c) => `"${String(c).replaceAll('"', '""')}"`).join(";"));
    }
    const blob = new Blob([lines.join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "qr-codes.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function save(id: string) {
    const d = drafts[id];
    if (!d) return;
    setSavingId(id);
    setError(null);
    setNotice(null);
    const res = await fetch(`/api/qr/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        recipient_name: d.recipient_name,
        given_at: d.given_at || null,
        note: d.note,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setSavingId(null);
    if (!res.ok) {
      setError(data.error ?? "Speichern fehlgeschlagen");
      return;
    }
    // Update ONLY the saved card — preserve unsaved edits on all other cards!
    setItems((prev) =>
      prev.map((q) =>
        q.id === id
          ? {
              ...q,
              recipient_name: data.recipient_name ?? null,
              given_at: data.given_at ?? null,
              note: data.note ?? null,
            }
          : q,
      ),
    );
    setDrafts((prev) => ({
      ...prev,
      [id]: {
        recipient_name: data.recipient_name ?? "",
        given_at: data.given_at ? String(data.given_at).slice(0, 10) : "",
        note: data.note ?? "",
      },
    }));
    setNotice(`Code ${data.copy_code ?? ""} gespeichert.`);
  }

  async function toggleStatus(q: QrRow) {
    const nextStatus = q.status === "active" ? "paused" : "active";
    setSavingId(q.id);
    setError(null);
    const res = await fetch(`/api/qr/${q.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    const data = await res.json().catch(() => ({}));
    setSavingId(null);
    if (!res.ok) {
      setError(data.error ?? "Status konnte nicht geändert werden");
      return;
    }
    setItems((prev) =>
      prev.map((item) =>
        item.id === q.id ? { ...item, status: data.status } : item,
      ),
    );
    setNotice(
      nextStatus === "paused"
        ? `QR-Code ${q.copy_code ?? ""} pausiert.`
        : `QR-Code ${q.copy_code ?? ""} wieder aktiviert.`,
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="QR-Verwaltung"
        title="Ausgegebene Druckkarten"
        tip="Pro Exemplar: Empfänger, Notiz, pausieren. Codes stammen aus Druckkarten-Serien."
        description="Empfänger, Ausgabedatum, Notizen und Status für jeden einzelnen gedruckten QR-Code pflegen."
      />

      {error ? (
        <StatusBanner tone="danger" message={error} onDismiss={() => setError(null)} />
      ) : null}
      {notice ? (
        <StatusBanner tone="success" message={notice} onDismiss={() => setNotice(null)} />
      ) : null}

      {!loaded ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <Card tip="Liste aller QR-Exemplare aus Druckkarten-Serien. Pausieren stoppt neue Scans.">
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="w-full sm:max-w-xs">
              <Input
                label="Suche"
                tip="Filtert nach Copy-Code, Empfängername oder Notiz."
                placeholder="Code, Firma, Notiz…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["all", "Alle"],
                  ["assigned", "Ausgegeben"],
                  ["free", "Noch frei"],
                  ["paused", "Pausiert"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFilter(id)}
                  className={`h-11 rounded-full border px-4 text-sm transition ${
                    filter === id
                      ? "border-accent bg-accent/15 text-text"
                      : "border-border text-muted hover:border-accent hover:text-text"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            {serieFilter ? (
              <p className="text-sm text-muted">
                Serie hervorgehoben ·{" "}
                <Link href="/app/qr" className="text-accent underline-offset-2 hover:underline">
                  Alle Serien anzeigen
                </Link>
              </p>
            ) : (
              <p className="text-sm text-muted">Nach Serien gruppiert</p>
            )}
            <Button type="button" variant="secondary" onClick={exportCsv}>
              CSV exportieren
            </Button>
          </div>

          <div className="space-y-8">
            {grouped.map(([serieId, group]) => (
              <section
                key={serieId}
                className={`space-y-3 rounded-[var(--r-md)] p-1 ${
                  serieFilter && serieId === serieFilter
                    ? "ring-2 ring-accent/50 ring-offset-2 ring-offset-[var(--bg)]"
                    : ""
                }`}
              >
                <h3 className="text-sm font-semibold text-text">
                  {group.title}
                  <span className="ml-2 font-normal text-muted">
                    · {group.rows.length} Codes
                  </span>
                </h3>
          <ul className="space-y-4">
            {group.rows.map((q) => {
              const d = drafts[q.id] ?? {
                recipient_name: "",
                given_at: "",
                note: "",
              };
              const isPaused = q.status !== "active";
              const isBusy = savingId === q.id;
              const highlighted = Boolean(serieFilter && q.short_card_id === serieFilter);
              return (
                <li
                  key={q.id}
                  className={`rounded-[var(--r-md)] border p-4 ${
                    highlighted
                      ? "border-accent/50 bg-accent/5"
                      : isPaused
                        ? "border-danger/30 bg-surface-2/60"
                        : "border-border bg-surface-2"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-mono text-base font-semibold text-text">
                          {q.copy_code ?? "—"}
                        </p>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wide ${
                            isPaused
                              ? "border-danger/40 bg-danger/10 text-danger"
                              : "border-success/40 bg-success/10 text-success"
                          }`}
                        >
                          {isPaused ? "Pausiert" : "Aktiv"}
                        </span>
                        <span className="text-xs text-muted">
                          Ex. {q.copy_index ?? "–"} · {q.scan_count} Scans
                        </span>
                      </div>
                      <p className="label-meta mt-1">
                        {q.short_card_title ?? q.label}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {q.copy_code ? (
                        <CopyButton value={q.copy_code} label="Code kopieren" />
                      ) : null}
                      {q.has_svg ? (
                        <a
                          href={`/api/qr/${q.id}?svg=1`}
                          className="inline-flex h-11 items-center rounded-full border border-border px-4 text-xs font-semibold text-text transition hover:border-accent"
                        >
                          SVG ↓
                        </a>
                      ) : null}
                      <Button
                        type="button"
                        variant={isPaused ? "primary" : "secondary"}
                        disabled={isBusy}
                        onClick={() => void toggleStatus(q)}
                      >
                        {isPaused ? "Reaktivieren" : "Pausieren"}
                      </Button>
                    </div>
                  </div>

                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <Input
                      label="Empfänger / Unternehmen"
                      placeholder="z. B. Muster GmbH · Frau Beispiel"
                      value={d.recipient_name}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [q.id]: { ...d, recipient_name: e.target.value },
                        }))
                      }
                    />
                    <Input
                      label="Ausgegeben am"
                      type="date"
                      value={d.given_at}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [q.id]: { ...d, given_at: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <div className="mt-3">
                    <Textarea
                      label="Notiz"
                      placeholder="Gesprächskontext, Messe, Position…"
                      value={d.note}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [q.id]: { ...d, note: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <div className="mt-3">
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={isBusy}
                      onClick={() => void save(q.id)}
                    >
                      {isBusy ? "Speichert…" : "Speichern"}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
              </section>
            ))}
            {visible.length === 0 ? (
              <p className="py-4 text-sm text-muted">
                {items.length === 0 ? (
                  <>
                    Noch keine QR-Codes vorhanden.{" "}
                    <Link href="/app/kurzinfos" className="text-accent hover:underline">
                      Erste Druckkarten-Serie erzeugen →
                    </Link>
                  </>
                ) : (
                  "Keine QR-Codes entsprechen dem aktuellen Filter."
                )}
              </p>
            ) : null}
          </div>
        </Card>
      )}
    </div>
  );
}

export default function QrManagePage() {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <QrManageInner />
    </Suspense>
  );
}
