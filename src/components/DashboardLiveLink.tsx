"use client";

import { CopyButton } from "@/components/ui";

export function DashboardLiveLink({ url }: { url: string }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="min-w-0 break-all font-mono text-sm text-accent underline-offset-2 hover:underline"
      >
        {url}
      </a>
      <div className="flex shrink-0 flex-wrap gap-2">
        <CopyButton value={url} label="Link kopieren" variant="primary" />
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-11 items-center rounded-full border border-border px-4 text-sm font-semibold text-text transition hover:border-accent"
        >
          Öffnen ↗
        </a>
      </div>
    </div>
  );
}
