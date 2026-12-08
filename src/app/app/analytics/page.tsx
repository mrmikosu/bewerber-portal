"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui";

type Analytics = {
  total_scans: number;
  total_sessions: number;
  avg_dwell_ms: number;
  by_qr: Array<{
    qr_code_id: string;
    label: string;
    scans: number;
    sessions: number;
    avg_dwell_ms: number;
  }>;
};

function fmt(ms: number) {
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s} s`;
  return `${Math.floor(s / 60)} min ${s % 60} s`;
}

export default function AnalyticsPage() {
  const [data, setData] = useState<Analytics | null>(null);

  useEffect(() => {
    void fetch("/api/analytics")
      .then((r) => r.json())
      .then(setData);
  }, []);

  if (!data) return <p className="text-muted">Laden…</p>;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card><p className="text-xs uppercase text-muted">Scans</p><p className="mt-2 text-3xl">{data.total_scans}</p></Card>
        <Card><p className="text-xs uppercase text-muted">Sessions</p><p className="mt-2 text-3xl">{data.total_sessions}</p></Card>
        <Card><p className="text-xs uppercase text-muted">Ø Verweildauer</p><p className="mt-2 text-3xl">{fmt(data.avg_dwell_ms)}</p></Card>
      </div>
      <Card title="Nach Kurzinfo-QR">
        {data.by_qr.length === 0 ? (
          <p className="text-sm text-muted">Noch keine Daten.</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {data.by_qr.map((q) => (
              <li key={q.qr_code_id} className="flex justify-between gap-3">
                <span>{q.label}</span>
                <span className="text-accent tabular-nums">
                  {q.scans} scans · {q.sessions} sessions · Ø {fmt(q.avg_dwell_ms)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
