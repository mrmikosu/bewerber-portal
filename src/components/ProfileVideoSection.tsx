"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Button, Card, ConfirmDialog } from "@/components/ui";

type VideoMeta = {
  mime: string | null;
  present: boolean;
  size_bytes: number | null;
};

function fmtSize(bytes: number | null) {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}

type Props = {
  onNotice?: (msg: string) => void;
  onError?: (msg: string) => void;
};

export function ProfileVideoSection({ onNotice, onError }: Props) {
  const [loaded, setLoaded] = useState(false);
  const [video, setVideo] = useState<VideoMeta | null>(null);
  const [videoVersion, setVideoVersion] = useState(1);
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  async function refresh() {
    try {
      const r = await fetch("/api/media/video");
      if (!r.ok) throw new Error("Video-Status konnte nicht geladen werden.");
      const d = await r.json();
      setVideo(d.video ?? null);
    } catch (e) {
      onError?.(String((e as Error).message ?? e));
    } finally {
      setLoaded(true);
    }
  }

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    setProgress(0);

    const fd = new FormData();
    fd.append("file", file);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/media/video");
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable) {
        setProgress(Math.round((ev.loaded / ev.total) * 100));
      }
    };
    xhr.onload = () => {
      setBusy(false);
      setProgress(null);
      if (xhr.status >= 200 && xhr.status < 300) {
        const res = JSON.parse(xhr.responseText || "{}") as {
          mime?: string;
          size_bytes?: number;
        };
        setVideo({
          present: true,
          mime: res.mime ?? file.type,
          size_bytes: res.size_bytes ?? file.size,
        });
        setVideoVersion((v) => v + 1);
        setFile(null);
        if (inputRef.current) inputRef.current.value = "";
        onNotice?.(
          "Video gespeichert. Aktualisieren Sie Ihre Mappe, um es öffentlich anzuzeigen.",
        );
      } else {
        try {
          const data = JSON.parse(xhr.responseText || "{}") as { error?: string };
          onError?.(data.error ?? "Upload fehlgeschlagen");
        } catch {
          onError?.("Upload fehlgeschlagen");
        }
      }
    };
    xhr.onerror = () => {
      setBusy(false);
      setProgress(null);
      onError?.("Netzwerkfehler beim Hochladen");
    };
    xhr.send(fd);
  }

  async function onDelete() {
    setBusy(true);
    const res = await fetch("/api/media/video", { method: "DELETE" });
    setBusy(false);
    setConfirmDelete(false);
    if (!res.ok) {
      onError?.("Video konnte nicht entfernt werden.");
      return;
    }
    setVideo(null);
    onNotice?.("Video entfernt.");
  }

  return (
    <>
      <Card
        id="video"
        className="scroll-mt-24"
        title="Video-Bewerbung"
        tip="Erscheint in der Mappe als CRT-Thumbnail oben rechts. MP4/WebM/MOV, max. 100 MB."
        description={
          video?.present
            ? `${video.mime ?? "Video"}${video.size_bytes ? ` · ${fmtSize(video.size_bytes)}` : ""}`
            : "Kurze persönliche Vorstellung (MP4/WebM/MOV, max. 100 MB)."
        }
      >
        {!loaded ? (
          <p className="text-sm text-muted">Lädt…</p>
        ) : (
          <div className="space-y-5">
            {video?.present ? (
              <div className="space-y-3">
                <video
                  key={videoVersion}
                  controls
                  playsInline
                  preload="metadata"
                  src={`/api/media/video?stream=1&v=${videoVersion}`}
                  className="w-full max-w-2xl rounded-[var(--r-md)] border border-border bg-black"
                />
                <div className="flex flex-wrap gap-2">
                  <Link href="/app/mappe/veroeffentlichen">
                    <Button type="button" variant="secondary">
                      In Mappe aktualisieren
                    </Button>
                  </Link>
                  <Button
                    type="button"
                    variant="danger"
                    disabled={busy}
                    onClick={() => setConfirmDelete(true)}
                  >
                    Video löschen
                  </Button>
                </div>
              </div>
            ) : null}

            <form onSubmit={onSubmit} className="space-y-4">
              <p className="text-sm font-medium text-text">
                {video?.present ? "Video ersetzen" : "Video hochladen"}
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex h-11 cursor-pointer items-center rounded-full border border-border px-5 text-sm font-semibold text-text transition hover:border-accent">
                  Videodatei wählen
                  <input
                    ref={inputRef}
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime,video/ogg"
                    className="hidden"
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  />
                </label>
                <span className="text-sm text-muted">
                  {file ? `${file.name} (${fmtSize(file.size)})` : "Keine Datei ausgewählt"}
                </span>
              </div>

              {progress !== null ? (
                <div className="space-y-1">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
                    <div
                      className="h-full bg-accent transition-[width] duration-150"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <p className="text-xs text-muted">{progress}% hochgeladen…</p>
                </div>
              ) : null}

              <Button type="submit" disabled={busy || !file}>
                {busy ? "Lädt hoch…" : "Video hochladen"}
              </Button>
            </form>
          </div>
        )}
      </Card>

      <ConfirmDialog
        open={confirmDelete}
        title="Video wirklich löschen?"
        message="Das Bewerbungsvideo wird aus Ihrem Profil entfernt. Nach dem nächsten Mappe-Update verschwindet es auch öffentlich."
        confirmLabel="Löschen"
        danger
        busy={busy}
        onConfirm={() => void onDelete()}
        onCancel={() => setConfirmDelete(false)}
      />
    </>
  );
}
