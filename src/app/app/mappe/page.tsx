"use client";

import { useEffect, useState } from "react";
import { Button, Card } from "@/components/ui";

export default function MappePage() {
  const [status, setStatus] = useState<string | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void (async () => {
      const res = await fetch("/api/mappe");
      const data = await res.json();
      setStatus(data.status);
    })();
  }, []);

  async function publish() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/mappe", { method: "POST" });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Publish fehlgeschlagen");
      return;
    }
    setStatus(data.status);
    setUrl(data.public_url);
  }

  return (
    <Card title="Bewerbungsmappe" description="Eine Token-URL – nur nach Publish sichtbar.">
      {error ? <p className="mb-3 text-sm text-red-300">{error}</p> : null}
      <p className="mb-4 text-sm text-muted">
        Status: {status === "published" ? "veröffentlicht" : "noch nicht veröffentlicht"}
      </p>
      <Button onClick={() => void publish()} disabled={busy}>
        {busy ? "…" : status === "published" ? "Erneut veröffentlichen" : "Mappe veröffentlichen"}
      </Button>
      {url ? (
        <div className="mt-4 break-all rounded-md border border-white/10 p-3 text-sm">
          <a className="text-accent hover:underline" href={url} target="_blank" rel="noreferrer">
            {url}
          </a>
        </div>
      ) : null}
    </Card>
  );
}
