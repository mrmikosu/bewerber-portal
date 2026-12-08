"use client";

import { FormEvent, useEffect, useState } from "react";
import { Button, Card } from "@/components/ui";

export default function VideoPage() {
  const [present, setPresent] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void fetch("/api/media/video")
      .then((r) => r.json())
      .then((d) => setPresent(Boolean(d.video?.present)));
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    setMsg(null);
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/media/video", { method: "POST", body: fd });
    setBusy(false);
    if (!res.ok) {
      setMsg("Upload fehlgeschlagen");
      return;
    }
    setPresent(true);
    setFile(null);
    setMsg("Video gespeichert. Nach Mappe-Publish erscheint es öffentlich.");
  }

  return (
    <Card title="Video-Bewerbung" description="MP4/WebM, max. 100MB">
      {present ? <p className="mb-3 text-sm text-accent">Video hinterlegt</p> : null}
      {msg ? <p className="mb-3 text-sm text-muted">{msg}</p> : null}
      <form onSubmit={(e) => void onSubmit(e)} className="space-y-3">
        <input
          type="file"
          accept="video/*"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="block w-full text-sm text-muted file:mr-3 file:rounded-md file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-text"
        />
        <Button type="submit" disabled={busy || !file}>
          {busy ? "…" : "Hochladen"}
        </Button>
      </form>
    </Card>
  );
}
