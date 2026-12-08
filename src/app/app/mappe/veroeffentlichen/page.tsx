"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Button,
  Card,
  ConfirmDialog,
  CopyButton,
  Input,
  PageHeader,
  Skeleton,
  StatusBanner,
} from "@/components/ui";
import {
  SECTION_LABELS,
  TEMPLATE_HINTS,
  TEMPLATE_LABELS,
  type PublishSection,
  type PublishTemplate,
  type SectionId,
} from "@/lib/mappe";

type DocRow = {
  id: string;
  title: string;
  size_bytes: number;
  sort_order: number;
};

export default function PublishSettingsPage() {
  const [loaded, setLoaded] = useState(false);
  const [template, setTemplate] = useState<PublishTemplate>("dark");
  const [sections, setSections] = useState<PublishSection[]>([]);
  const [videoCrt, setVideoCrt] = useState(true);
  const [docs, setDocs] = useState<DocRow[]>([]);
  const [previewHtml, setPreviewHtml] = useState("");
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "mobile">("desktop");
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [publicUrl, setPublicUrl] = useState<string | null>(null);
  const [publishedAt, setPublishedAt] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [uploadTitle, setUploadTitle] = useState("");
  const [deleteDocRow, setDeleteDocRow] = useState<DocRow | null>(null);
  const [confirmRotate, setConfirmRotate] = useState(false);

  // Serialize settings saves so rapid clicks never persist stale order
  const saveSeqRef = useRef(0);

  const refreshPreview = useCallback(
    async (
      nextTemplate?: PublishTemplate,
      nextSections?: PublishSection[],
      nextVideoCrt?: boolean,
    ) => {
      try {
        const res = await fetch("/api/mappe/preview", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            template: nextTemplate ?? template,
            sections: nextSections ?? sections,
            video_crt: nextVideoCrt ?? videoCrt,
          }),
        });
        if (!res.ok) return;
        setPreviewHtml(await res.text());
      } catch {
        /* ignore transient preview error */
      }
    },
    [template, sections, videoCrt],
  );

  useEffect(() => {
    void (async () => {
      try {
        const [settingsRes, docsRes, mappeRes] = await Promise.all([
          fetch("/api/mappe/settings"),
          fetch("/api/mappe/documents"),
          fetch("/api/mappe"),
        ]);
        const settings = await settingsRes.json().catch(() => ({}));
        const docsData = await docsRes.json().catch(() => ({}));
        const mappe = await mappeRes.json().catch(() => ({}));
        if (settingsRes.ok) {
          setTemplate(settings.template);
          setSections(settings.sections);
          const crt = settings.video_crt !== false;
          setVideoCrt(crt);
          await refreshPreview(settings.template, settings.sections, crt);
        }
        if (docsRes.ok) setDocs(docsData.documents ?? []);
        if (mappeRes.ok && mappe.status === "published") {
          setPublicUrl(mappe.public_url ?? null);
          setPublishedAt(mappe.published_at ?? null);
        }
      } catch {
        setError("Einstellungen konnten nicht geladen werden.");
      } finally {
        setLoaded(true);
      }
    })();
    // initial load only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function saveSettings(
    nextTemplate: PublishTemplate,
    nextSections: PublishSection[],
    nextVideoCrt: boolean = videoCrt,
  ): Promise<boolean> {
    const seq = ++saveSeqRef.current;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/mappe/settings", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          template: nextTemplate,
          sections: nextSections,
          video_crt: nextVideoCrt,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (seq !== saveSeqRef.current) return true;
      setSaving(false);
      if (!res.ok) {
        setError(data.error ?? "Speichern fehlgeschlagen");
        return false;
      }
      setMsg("Einstellungen gespeichert");
      await refreshPreview(nextTemplate, nextSections, nextVideoCrt);
      return true;
    } catch {
      if (seq === saveSeqRef.current) setSaving(false);
      setError("Netzwerkfehler beim Speichern");
      return false;
    }
  }

  async function selectTemplate(id: PublishTemplate) {
    setTemplate(id);
    await saveSettings(id, sections, videoCrt);
  }

  function toggleSection(id: SectionId) {
    const next = sections.map((s) =>
      s.id === id ? { ...s, enabled: !s.enabled } : s,
    );
    setSections(next);
    void saveSettings(template, next, videoCrt);
  }

  function moveSection(index: number, dir: -1 | 1) {
    const target = index + dir;
    if (target < 0 || target >= sections.length) return;
    const next = [...sections];
    const tmp = next[index]!;
    next[index] = next[target]!;
    next[target] = tmp;
    setSections(next);
    void saveSettings(template, next, videoCrt);
  }

  function toggleVideoCrt() {
    const next = !videoCrt;
    setVideoCrt(next);
    // CRT only appears in the video section — turn that section on when enabling CRT
    let nextSections = sections;
    if (next) {
      const videoOff = sections.some((s) => s.id === "video" && !s.enabled);
      if (videoOff) {
        nextSections = sections.map((s) =>
          s.id === "video" ? { ...s, enabled: true } : s,
        );
        setSections(nextSections);
      }
    }
    void saveSettings(template, nextSections, next);
  }

  async function uploadDoc(file: File | null) {
    if (!file) return;
    setUploadingDoc(true);
    setError(null);
    const form = new FormData();
    form.set("file", file);
    if (uploadTitle.trim()) form.set("title", uploadTitle.trim());
    try {
      const res = await fetch("/api/mappe/documents", { method: "POST", body: form });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Upload fehlgeschlagen");
        return;
      }
      setUploadTitle("");
      const list = await fetch("/api/mappe/documents");
      const listData = await list.json().catch(() => ({}));
      setDocs(listData.documents ?? []);
      setMsg("PDF hochgeladen");
      await refreshPreview();
    } finally {
      setUploadingDoc(false);
    }
  }

  async function renameDoc(id: string, title: string) {
    const res = await fetch(`/api/mappe/documents/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? "Umbenennen fehlgeschlagen");
      return;
    }
    setDocs((prev) => prev.map((d) => (d.id === id ? { ...d, title } : d)));
    setMsg("Dokumenttitel gespeichert");
    await refreshPreview();
  }

  async function moveDoc(index: number, dir: -1 | 1) {
    const target = index + dir;
    if (target < 0 || target >= docs.length) return;
    const next = [...docs];
    const tmp = next[index]!;
    next[index] = next[target]!;
    next[target] = tmp;
    const reindexed = next.map((d, idx) => ({ ...d, sort_order: idx }));
    setDocs(reindexed);
    const res = await fetch("/api/mappe/documents", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ordered_ids: reindexed.map((d) => d.id) }),
    });
    if (!res.ok) {
      setError("Sortierung fehlgeschlagen");
      return;
    }
    const data = await res.json().catch(() => ({}));
    if (Array.isArray(data.documents)) {
      setDocs(
        data.documents.map(
          (d: {
            id: string;
            title: string;
            size_bytes: number;
            sort_order: number;
          }) => ({
            id: d.id,
            title: d.title,
            size_bytes: d.size_bytes,
            sort_order: d.sort_order,
          }),
        ),
      );
    }
    await refreshPreview();
  }

  async function confirmDeleteDoc() {
    if (!deleteDocRow) return;
    const id = deleteDocRow.id;
    const res = await fetch(`/api/mappe/documents/${id}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    setDeleteDocRow(null);
    if (!res.ok) {
      setError(data.error ?? "Löschen fehlgeschlagen");
      return;
    }
    setDocs((prev) => prev.filter((d) => d.id !== id));
    setMsg("Dokument gelöscht");
    await refreshPreview();
  }

  async function publish(rotateToken = false) {
    setBusy(true);
    setError(null);
    setMsg(null);
    const saved = await saveSettings(template, sections);
    if (!saved) {
      setBusy(false);
      return;
    }
    try {
      const res = await fetch("/api/mappe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ rotate_token: rotateToken }),
      });
      const data = await res.json().catch(() => ({}));
      setBusy(false);
      setConfirmRotate(false);
      if (!res.ok) {
        setError(data.error ?? "Veröffentlichung fehlgeschlagen");
        return;
      }
      setPublicUrl(data.public_url ?? null);
      setPublishedAt(data.published_at ?? new Date().toISOString());
      setMsg(
        rotateToken
          ? "Neuer geheimer Link erzeugt — alter Direktlink wurde gesperrt (QR-Codes folgen automatisch)."
          : publicUrl
            ? "Öffentliche Mappe unter dem bestehenden Link aktualisiert."
            : "Mappe erfolgreich veröffentlicht.",
      );
    } catch {
      setBusy(false);
      setError("Netzwerkfehler beim Veröffentlichen");
    }
  }

  function openPreviewTab() {
    if (!previewHtml) return;
    const blob = new Blob([previewHtml], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank", "noopener,noreferrer");
    setTimeout(() => URL.revokeObjectURL(url), 15_000);
  }

  const allDisabled = sections.length > 0 && sections.every((s) => !s.enabled);

  if (!loaded) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-14 w-1/2" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Mappe"
        title="Veröffentlichungseinstellungen"
        tip="Vorlage, Abschnitte und PDFs. Veröffentlichen speichert einen unveränderlichen Snapshot."
        description="Vorlage, Reihenfolge der Blöcke und PDF-Unterlagen konfigurieren — mit direkter Live-Vorschau."
        action={
          <Link
            href="/app/mappe"
            className="text-sm text-muted transition hover:text-text"
          >
            ← Zur Übersicht
          </Link>
        }
      />

      {error ? (
        <StatusBanner tone="danger" message={error} onDismiss={() => setError(null)} />
      ) : null}
      {msg ? (
        <StatusBanner
          tone="success"
          message={`${msg}${saving ? " …" : ""}`}
          onDismiss={() => setMsg(null)}
        />
      ) : null}
      {allDisabled ? (
        <StatusBanner
          tone="info"
          message="Alle Abschnitte sind deaktiviert — die öffentliche Seite wäre leer."
        />
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]">
        <div className="space-y-5">
          <Card
            title="Vorlage"
            tip="Sieben Layouts. Ändert nur Darstellung — Inhalt kommt aus dem Profil."
            description="Bestimmt Typografie, Farbpalette und Struktur der öffentlichen Mappe."
          >
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {(Object.keys(TEMPLATE_LABELS) as PublishTemplate[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => void selectTemplate(id)}
                  className={`rounded-[var(--r-md)] border p-3 text-left transition-[border-color,transform] duration-150 hover:-translate-y-0.5 ${
                    template === id
                      ? "border-accent bg-surface-2"
                      : "border-border hover:border-accent"
                  }`}
                >
                  <p className="text-sm font-semibold text-text">{TEMPLATE_LABELS[id]}</p>
                  <p className="mt-1 text-xs text-muted">{TEMPLATE_HINTS[id]}</p>
                </button>
              ))}
            </div>
          </Card>

          <Card
            title="Video-Darstellung"
            tip="CRT schwebt oben rechts als Thumbnail, wächst bei Hover, Start startet das Video."
            description="Wenn ein Bewerbungsvideo vorhanden ist, kann es im stilisierten Röhrenfernseher erscheinen."
          >
            <label className="flex cursor-pointer items-start gap-3 text-sm text-text">
              <input
                type="checkbox"
                checked={videoCrt}
                onChange={() => toggleVideoCrt()}
                className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
              />
              <span>
                <span className="font-medium">Röhrenfernseher</span>
                <span className="mt-1 block text-xs text-muted">
                  Schwebendes CRT-Thumbnail oben rechts; bei Hover größer; „Start“ spielt ab. Aus =
                  schlichter Video-Player in der Video-Sektion.
                </span>
              </span>
            </label>
            {videoCrt && sections.some((s) => s.id === "video" && !s.enabled) ? (
              <p className="mt-3 text-xs text-danger">
                Der Abschnitt „Video“ ist unten deaktiviert — ohne ihn erscheint kein
                Fernseher. Abschnitt aktivieren oder Röhrenfernseher erneut
                einschalten.
              </p>
            ) : null}
          </Card>

          <Card
            title="Abschnitte & Reihenfolge"
            tip="An/Aus und ↑↓ steuern, was in der öffentlichen Mappe erscheint und in welcher Reihenfolge."
            description="Sichtbarkeit und Reihenfolge wirken direkt in allen 7 Vorlagen."
          >
            <ul className="space-y-2">
              {sections.map((sec, index) => (
                <li
                  key={sec.id}
                  className="flex flex-wrap items-center gap-2 rounded-[var(--r-md)] border border-border px-3 py-2"
                >
                  <label className="flex flex-1 cursor-pointer items-center gap-2.5 text-sm text-text">
                    <input
                      type="checkbox"
                      checked={sec.enabled}
                      onChange={() => toggleSection(sec.id)}
                      className="h-4 w-4 accent-[var(--accent)]"
                    />
                    {SECTION_LABELS[sec.id]}
                  </label>
                  <Button
                    type="button"
                    variant="secondary"
                    className="h-11 min-w-11 px-3"
                    disabled={index === 0}
                    onClick={() => moveSection(index, -1)}
                    aria-label={`${SECTION_LABELS[sec.id]} nach oben`}
                  >
                    ↑
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    className="h-11 min-w-11 px-3"
                    disabled={index === sections.length - 1}
                    onClick={() => moveSection(index, 1)}
                    aria-label={`${SECTION_LABELS[sec.id]} nach unten`}
                  >
                    ↓
                  </Button>
                </li>
              ))}
            </ul>
          </Card>

          <Card
            title="Dokumente (PDF)"
            tip="Nur PDF, max. 10 × 10 MB. Beim Publish in den Snapshot kopiert — spätere Uploads ändern alte Links nicht."
            description="Max. 10 PDF-Dateien, je 10 MB. Werden beim Veröffentlichen fest in den Snapshot kopiert."
          >
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end">
              <Input
                label="Titel (optional)"
                placeholder="z. B. Lebenslauf oder Zeugnisse"
                value={uploadTitle}
                onChange={(e) => setUploadTitle(e.target.value)}
              />
              <label className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border px-5 text-sm font-semibold transition hover:border-accent">
                {uploadingDoc ? "Lädt hoch…" : "PDF wählen"}
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  disabled={uploadingDoc}
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0] ?? null;
                    e.target.value = "";
                    void uploadDoc(f);
                  }}
                />
              </label>
            </div>
            {docs.length === 0 ? (
              <p className="text-sm text-muted">Noch keine Dokumente hochgeladen.</p>
            ) : (
              <ul className="space-y-2">
                {docs.map((d, index) => (
                  <li
                    key={d.id}
                    className="flex flex-wrap items-center gap-2 rounded-[var(--r-md)] border border-border px-3 py-2"
                  >
                    <input
                      className="h-11 min-w-[10rem] flex-1 rounded-[var(--r-md)] border border-border bg-surface-2 px-3 text-sm outline-none focus:border-accent"
                      defaultValue={d.title}
                      aria-label="Dokumenttitel"
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.currentTarget.blur();
                        }
                      }}
                      onBlur={(e) => {
                        const v = e.target.value.trim();
                        if (!v) {
                          e.target.value = d.title;
                          return;
                        }
                        if (v !== d.title) void renameDoc(d.id, v);
                      }}
                    />
                    <span className="text-xs text-muted tabular-nums">
                      {Math.max(1, Math.round(d.size_bytes / 1024))} KB
                    </span>
                    <Button
                      type="button"
                      variant="secondary"
                      className="h-11 min-w-11 px-3"
                      disabled={index === 0}
                      onClick={() => void moveDoc(index, -1)}
                      aria-label="Dokument nach oben"
                    >
                      ↑
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      className="h-11 min-w-11 px-3"
                      disabled={index === docs.length - 1}
                      onClick={() => void moveDoc(index, 1)}
                      aria-label="Dokument nach unten"
                    >
                      ↓
                    </Button>
                    <a
                      href={`/api/mappe/documents/${d.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-11 items-center rounded-full border border-border px-4 text-xs font-semibold text-text transition hover:border-accent"
                    >
                      PDF ↗
                    </a>
                    <Button
                      type="button"
                      variant="danger"
                      onClick={() => setDeleteDocRow(d)}
                    >
                      Löschen
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card
            title="Veröffentlichen"
            tip="Aktualisieren behält denselben Link. „Neuen Link erzeugen“ invalidiert alte URLs und gedruckte QR."
            description={
              publicUrl
                ? "Aktualisieren behält Ihren bisherigen Link und alle gedruckten QR-Codes aktiv."
                : "Erzeugt Ihre geheime Token-URL für Recruiter und Druckkarten-QR-Codes."
            }
          >
            <div className="flex flex-wrap gap-2">
              <Button type="button" onClick={() => void publish(false)} disabled={busy}>
                {busy
                  ? "Veröffentlicht…"
                  : publicUrl
                    ? "Mappe aktualisieren"
                    : "Mappe veröffentlichen"}
              </Button>
              {publicUrl ? (
                <Button
                  type="button"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => setConfirmRotate(true)}
                >
                  Neuen Link erzeugen
                </Button>
              ) : null}
            </div>

            {publicUrl ? (
              <div className="mt-4 rounded-[var(--r-md)] border border-border bg-surface-2 p-4">
                <p className="label-meta mb-1.5">
                  Aktiver Live-Link
                  {publishedAt
                    ? ` · Stand ${new Date(publishedAt).toLocaleString("de-DE", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}`
                    : ""}
                </p>
                <a
                  className="block break-all font-mono text-sm text-accent hover:underline"
                  href={publicUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {publicUrl}
                </a>
                <div className="mt-3 flex flex-wrap gap-2">
                  <CopyButton value={publicUrl} label="Link kopieren" />
                  <a
                    href={publicUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-11 items-center rounded-full border border-border px-4 text-sm font-semibold text-text transition hover:border-accent"
                  >
                    Öffnen ↗
                  </a>
                </div>
              </div>
            ) : null}
          </Card>
        </div>

        <Card
          title="Live-Vorschau"
          tip="Zeigt das aktuelle Layout ohne Dwell-Tracking. Entspricht der öffentlichen Mappe nach Publish."
          description="Aktualisiert sich automatisch bei Änderungen."
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1.5">
              {(
                [
                  ["desktop", "Desktop"],
                  ["mobile", "Mobil (390 px)"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPreviewDevice(id)}
                  className={`h-10 rounded-full border px-4 text-xs font-medium transition ${
                    previewDevice === id
                      ? "border-accent bg-accent/15 text-text"
                      : "border-border text-muted hover:border-accent hover:text-text"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <Button type="button" variant="secondary" onClick={openPreviewTab}>
              In neuem Tab öffnen ↗
            </Button>
          </div>
          <div className="flex justify-center overflow-hidden rounded-[var(--r-md)] border border-border bg-surface-2 p-2">
            <iframe
              title="Mappe Vorschau"
              sandbox="allow-scripts allow-same-origin"
              className={`h-[72vh] rounded-[var(--r-sm)] border border-border bg-white transition-[width] duration-200 ${
                previewDevice === "mobile" ? "w-[390px] max-w-full" : "w-full"
              }`}
              srcDoc={
                previewHtml ||
                "<p style='padding:1rem;font-family:sans-serif'>Vorschau wird geladen…</p>"
              }
            />
          </div>
        </Card>
      </div>

      <ConfirmDialog
        open={Boolean(deleteDocRow)}
        title="Dokument wirklich löschen?"
        message={`„${deleteDocRow?.title ?? ""}“ wird aus Ihrer Dokumentenliste entfernt.`}
        confirmLabel="Löschen"
        danger
        onConfirm={() => void confirmDeleteDoc()}
        onCancel={() => setDeleteDocRow(null)}
      />

      <ConfirmDialog
        open={confirmRotate}
        title="Neuen geheimen Link erzeugen?"
        message="Der bisherige Direktlink (/m/…) wird sofort gesperrt und liefert für Besucher eine Hinweis-Seite. Ihre gedruckten Druckkarten-QR-Codes leiten automatisch auf den neuen Link weiter."
        confirmLabel="Neuen Link erzeugen"
        danger
        busy={busy}
        onConfirm={() => void publish(true)}
        onCancel={() => setConfirmRotate(false)}
      />
    </div>
  );
}
