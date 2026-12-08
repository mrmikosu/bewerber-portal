"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Button,
  Card,
  CopyButton,
  PageHeader,
  Skeleton,
  StatusBanner,
} from "@/components/ui";

type MappeStatus = {
  status: string | null;
  published_at: string | null;
  public_url: string | null;
  stale?: boolean;
};

export default function MappePage() {
  const [data, setData] = useState<MappeStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/mappe");
        if (!res.ok) throw new Error("Mappe-Status konnte nicht geladen werden.");
        setData((await res.json()) as MappeStatus);
      } catch (e) {
        setError(String((e as Error).message ?? e));
      }
    })();
  }, []);

  const published = data?.status === "published" && Boolean(data.public_url);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        eyebrow="Mappe"
        title="Öffentliche Bewerbungsmappe"
        tip="Snapshot unter Token-URL. Neu veröffentlichen behält den Link, solange Sie nicht rotieren."
        description="Vorlage, sichtbare Abschnitte, PDF-Unterlagen und Ihren geheimen Live-Link verwalten. Die Mappe ist über den Link erreichbar — ohne Extra-Passwort."
      />

      {error ? <StatusBanner tone="danger" message={error} /> : null}
      {data?.stale ? (
        <StatusBanner
          tone="info"
          message="Profiländerungen sind noch nicht live. Unter „Layout, PDFs & Veröffentlichung bearbeiten“ erneut veröffentlichen."
        />
      ) : null}

      {!data && !error ? (
        <Skeleton className="h-48 w-full" />
      ) : (
        <Card
          title="Veröffentlichungsstatus"
          tip="Aktiven Link kopieren und teilen. Layout & PDFs unter „bearbeiten“."
          description="Updates übernehmen Ihren bestehenden Link automatisch — gedruckte QR-Codes bleiben gültig. Zugang nur über den geheimen Link (kein Mappe-Passwort)."
        >
          <p className="text-sm text-muted">
            Status:{" "}
            <span className={published ? "font-semibold text-success" : "text-text"}>
              {published ? "Aktiv veröffentlicht" : "Noch nicht veröffentlicht"}
            </span>
            {published && data?.published_at ? (
              <>
                {" "}
                · zuletzt aktualisiert am{" "}
                {new Date(data.published_at).toLocaleString("de-DE", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </>
            ) : null}
          </p>

          {published && data?.public_url ? (
            <div className="mt-4 rounded-[var(--r-md)] border border-border bg-surface-2 p-4">
              <p className="label-meta mb-2">Aktiver Mappe-Link</p>
              <a
                href={data.public_url}
                target="_blank"
                rel="noopener noreferrer"
                className="block break-all font-mono text-sm text-accent hover:underline"
              >
                {data.public_url}
              </a>
              <div className="mt-3 flex flex-wrap gap-2">
                <CopyButton value={data.public_url} label="Link kopieren" variant="primary" />
                <a
                  href={data.public_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-11 items-center rounded-full border border-border px-5 text-sm font-semibold text-text transition hover:border-accent"
                >
                  Mappe öffnen ↗
                </a>
              </div>
            </div>
          ) : null}

          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/app/mappe/veroeffentlichen">
              <Button type="button" variant={published ? "secondary" : "primary"}>
                {published
                  ? "Layout, PDFs & Veröffentlichung bearbeiten"
                  : "Jetzt einrichten & veröffentlichen"}
              </Button>
            </Link>
            {published ? (
              <Link href="/app/kurzinfos">
                <Button type="button" variant="secondary">
                  Druckkarten-Serie mit QR drucken
                </Button>
              </Link>
            ) : null}
          </div>
        </Card>
      )}
    </div>
  );
}
