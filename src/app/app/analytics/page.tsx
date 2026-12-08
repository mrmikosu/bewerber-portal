"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button, Card, PageHeader, Skeleton, StatusBanner } from "@/components/ui";

type Analytics = {
  total_scans: number;
  total_sessions: number;
  avg_dwell_ms: number;
  total_doc_clicks: number;
  devices: {
    mobile: number;
    tablet: number;
    desktop: number;
    unknown: number;
  };
  by_qr: Array<{
    qr_code_id: string;
    copy_code: string | null;
    recipient_name: string | null;
    label: string;
    status: string;
    scans: number;
    sessions: number;
    doc_clicks: number;
    avg_dwell_ms: number;
    last_scan_at: string | null;
  }>;
  by_doc: Array<{
    doc_id: string;
    doc_title: string;
    views: number;
    downloads: number;
    total: number;
  }>;
};

function fmtDuration(ms: number) {
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s} s`;
  return `${Math.floor(s / 60)} min ${s % 60} s`;
}

export default function AnalyticsPage() {
  const [data, setData] = useState<Analytics | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/analytics");
        const json = await res.json().catch(() => null);
        if (!res.ok || !json || !Array.isArray(json.by_qr)) {
          throw new Error(json?.error ?? "Analytics konnten nicht geladen werden.");
        }
        setData(json as Analytics);
      } catch (e) {
        setError(String((e as Error).message ?? e));
      }
    })();
  }, []);

  if (error) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Analytics"
          title="Scans, Besuche & Unterlagen"
          tip="Messwerte aus QR-Scans und Mappe-Besuchen — ohne Werbe-Cookies."
          description="Auswertung Ihrer QR-Karten, Verweildauer und geöffneten PDF-Dokumente."
        />
        <StatusBanner tone="danger" message={error} />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-14 w-1/2" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
        <Skeleton className="h-56" />
      </div>
    );
  }

  const deviceEntries = [
    { label: "Mobil", count: data.devices.mobile },
    { label: "Desktop", count: data.devices.desktop },
    { label: "Tablet", count: data.devices.tablet },
    { label: "Unbekannt", count: data.devices.unknown },
  ].filter((d) => d.count > 0);

  function exportCsv() {
    const header = [
      "copy_code",
      "recipient_name",
      "label",
      "status",
      "scans",
      "sessions",
      "doc_clicks",
      "avg_dwell_ms",
      "last_scan_at",
    ];
    const lines = [header.join(";")];
    for (const q of data!.by_qr) {
      lines.push(
        [
          q.copy_code ?? "",
          q.recipient_name ?? "",
          q.label,
          q.status,
          q.scans,
          q.sessions,
          q.doc_clicks,
          Math.round(q.avg_dwell_ms),
          q.last_scan_at ?? "",
        ]
          .map((c) => `"${String(c).replaceAll('"', '""')}"`)
          .join(";"),
      );
    }
    const blob = new Blob([lines.join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "analytics-qr.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Analytics"
        title="Scans, Besuche & Unterlagen"
        tip="Messwerte aus QR-Scans und Mappe-Besuchen — ohne Werbe-Cookies."
        description="Sehen Sie auf einen Blick, welche Druckkarte gescannt wurde, wie lange Recruiter gelesen haben und welche PDFs geöffnet wurden."
        action={
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" variant="secondary" onClick={exportCsv}>
              CSV exportieren
            </Button>
            <Link
              href="/app/qr"
              className="text-sm text-muted transition hover:text-text"
            >
              Zur QR-Verwaltung →
            </Link>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card tip="Scans über /q/… von Druckkarten.">
          <p className="label-meta">QR-Scans</p>
          <p className="mt-2 font-display text-3xl tabular-nums">{data.total_scans}</p>
        </Card>
        <Card tip="Besuche der öffentlichen Mappe (mit Dwell-Tracking).">
          <p className="label-meta">Mappe-Besuche</p>
          <p className="mt-2 font-display text-3xl tabular-nums">{data.total_sessions}</p>
        </Card>
        <Card tip="Durchschnittliche aktive Verweildauer auf der Mappe.">
          <p className="label-meta">Ø Verweildauer</p>
          <p className="mt-2 font-display text-3xl tabular-nums">
            {fmtDuration(data.avg_dwell_ms)}
          </p>
        </Card>
        <Card tip="Ansehen/Download von PDF-Unterlagen in der Mappe.">
          <p className="label-meta">PDF-Aufrufe</p>
          <p className="mt-2 font-display text-3xl tabular-nums">
            {data.total_doc_clicks}
          </p>
        </Card>
      </div>

      <Card
        tip="Einzelne QR-Exemplare mit Empfängername und Scan-Zahlen."
        title="Nach Druckkarten-QR & Empfänger"
        description="Empfängernamen und Notizen pflegen Sie unter QR-Verwaltung."
      >
        {data.by_qr.length === 0 ? (
          <p className="text-sm text-muted">
            Noch keine QR-Daten vorhanden.{" "}
            <Link href="/app/kurzinfos" className="text-accent hover:underline">
              Druckkarten-Serie anlegen →
            </Link>
          </p>
        ) : (
          <ul className="divide-y divide-border text-sm">
            {data.by_qr.map((q) => (
              <li
                key={q.qr_code_id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-text">
                      {q.recipient_name || q.label}
                    </span>
                    {q.copy_code ? (
                      <span className="rounded bg-surface-2 px-2 py-0.5 font-mono text-xs text-muted">
                        {q.copy_code}
                      </span>
                    ) : null}
                    {q.status !== "active" ? (
                      <span className="rounded-full border border-danger/40 bg-danger/10 px-2 py-0.5 text-[10px] uppercase text-danger">
                        Pausiert
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-0.5 text-xs text-muted">
                    {q.recipient_name ? q.label : "Noch kein Empfänger hinterlegt"}
                    {q.last_scan_at
                      ? ` · Letzter Scan: ${new Date(q.last_scan_at).toLocaleString("de-DE", {
                          dateStyle: "short",
                          timeStyle: "short",
                        })}`
                      : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums">
                  <span className="text-accent font-medium">
                    {q.scans} Scans · {q.sessions} Besuche · Ø {fmtDuration(q.avg_dwell_ms)}
                    {q.doc_clicks > 0 ? ` · ${q.doc_clicks} PDF` : ""}
                  </span>
                  <Link
                    href="/app/qr"
                    className="text-muted underline-offset-2 hover:text-text hover:underline"
                  >
                    Bearbeiten
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card
          title="Geöffnete PDF-Unterlagen"
          tip="Zählt Ansehen und Download je Dokument auf der Live-Mappe."
          description="Inline-Vorschauen und direkte Downloads auf Ihrer öffentlichen Mappe."
        >
          {data.by_doc.length === 0 ? (
            <p className="text-sm text-muted">Noch keine Dokument-Aufrufe protokolliert.</p>
          ) : (
            <ul className="divide-y divide-border text-sm">
              {data.by_doc.map((d) => (
                <li
                  key={d.doc_id}
                  className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                >
                  <span className="font-medium text-text">{d.doc_title}</span>
                  <span className="text-xs text-muted tabular-nums">
                    {d.views} Vorschau · {d.downloads} Download ·{" "}
                    <strong className="text-text">{d.total} gesamt</strong>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card
          title="Gerätetypen bei QR-Scans"
          tip="Grobe Klassifikation aus dem User-Agent beim Scan."
          description="Erkannt aus dem Browser beim Öffnen des QR-Links."
        >
          {deviceEntries.length === 0 ? (
            <p className="text-sm text-muted">Noch keine Scans ausgewertet.</p>
          ) : (
            <ul className="space-y-2.5 text-sm">
              {deviceEntries.map((d) => {
                const pct =
                  data.total_scans > 0
                    ? Math.round((d.count / data.total_scans) * 100)
                    : 0;
                return (
                  <li key={d.label} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-text">{d.label}</span>
                      <span className="text-muted tabular-nums">
                        {d.count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
                      <div
                        className="h-full rounded-full bg-accent"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
