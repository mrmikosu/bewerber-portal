"use client";

import { FormEvent, useEffect, useState } from "react";
import { TipTapEditor } from "@/components/TipTapEditor";
import { Button, Card, Input } from "@/components/ui";

type CardRow = {
  id: string;
  title: string;
  print_size: string;
  status: string;
  content_json: unknown;
};

const EMPTY = { type: "doc", content: [{ type: "paragraph" }] };

export default function KurzinfosPage() {
  const [items, setItems] = useState<CardRow[]>([]);
  const [title, setTitle] = useState("");
  const [printSize, setPrintSize] = useState("a6");
  const [content, setContent] = useState<unknown>(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function refresh() {
    const res = await fetch("/api/kurzinfos");
    const data = await res.json();
    setItems(data.items ?? []);
  }

  useEffect(() => {
    void refresh().catch(() => setError("Laden fehlgeschlagen"));
  }, []);

  async function create(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/kurzinfos", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title, print_size: printSize, content_json: content }),
    });
    setBusy(false);
    if (!res.ok) {
      setError("Anlegen fehlgeschlagen");
      return;
    }
    setTitle("");
    setContent(EMPTY);
    await refresh();
  }

  async function generate(id: string) {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/kurzinfos/${id}/generate`, { method: "POST" });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Generierung fehlgeschlagen");
      return;
    }
    await refresh();
  }

  return (
    <div className="space-y-6">
      {error ? <p className="text-sm text-red-300">{error}</p> : null}
      <Card title="Neue Kurzinfo" description="Nach Mappe-Publish QR + PDF erzeugen">
        <form onSubmit={(e) => void create(e)} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Titel" required value={title} onChange={(e) => setTitle(e.target.value)} />
            <label className="flex flex-col gap-1.5 text-xs uppercase tracking-[0.08em] text-muted">
              Format
              <select
                className="h-10 rounded-md border border-white/10 bg-ink/60 px-3 text-sm text-text"
                value={printSize}
                onChange={(e) => setPrintSize(e.target.value)}
              >
                <option value="business_card">Visitenkarte</option>
                <option value="a6">A6</option>
                <option value="a5">A5</option>
              </select>
            </label>
          </div>
          <TipTapEditor value={content} onChange={setContent} />
          <Button type="submit" disabled={busy}>Anlegen</Button>
        </form>
      </Card>

      <Card title="Ihre Kurzinfos">
        <ul className="space-y-3">
          {items.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-white/5 pb-3">
              <div>
                <p className="font-medium">{c.title}</p>
                <p className="text-xs text-muted">{c.print_size} · {c.status}</p>
              </div>
              <div className="flex gap-2">
                <Button variant="secondary" disabled={busy} onClick={() => void generate(c.id)}>
                  Generieren
                </Button>
                <a className="inline-flex h-10 items-center rounded-md border border-white/10 px-3 text-sm" href={`/api/kurzinfos/${c.id}/pdf`}>
                  PDF
                </a>
                <a className="inline-flex h-10 items-center rounded-md border border-white/10 px-3 text-sm" href={`/api/kurzinfos/${c.id}/qr`} target="_blank" rel="noreferrer">
                  QR
                </a>
              </div>
            </li>
          ))}
          {items.length === 0 ? <p className="text-sm text-muted">Noch keine Kurzinfos.</p> : null}
        </ul>
      </Card>
    </div>
  );
}
