"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  Button,
  Card,
  ConfirmDialog,
  Input,
  PageHeader,
  Skeleton,
  StatusBanner,
  Textarea,
} from "@/components/ui";
import {
  CAREER_KINDS,
  CAREER_KIND_LABELS,
  type CareerKind,
  type CareerPublic,
} from "@/lib/career";
import { ProfileVideoSection } from "@/components/ProfileVideoSection";

type Profile = {
  id: string;
  firstName: string;
  lastName: string;
  headline?: string | null;
  claimQuote?: string | null;
  skills?: string[];
  phone?: string | null;
  city?: string | null;
  street?: string | null;
  postalCode?: string | null;
  country?: string | null;
  shortBio?: string | null;
  miniBio?: string | null;
  linkedinUrl?: string | null;
  websiteUrl?: string | null;
  has_photo?: boolean;
  careers?: CareerPublic[];
};

type ReferenceRow = {
  id: string;
  name: string;
  role: string | null;
  url: string | null;
  has_logo: boolean;
  sort_order: number;
};

const emptyCareer = {
  kind: "job" as CareerKind,
  employer: "",
  position: "",
  location: "",
  startDate: "",
  endDate: "",
  description: "",
  featured: false,
  isHighestDegree: false,
  isCurrent: false,
};

export default function ProfilPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [skillsText, setSkillsText] = useState("");
  const [career, setCareer] = useState(emptyCareer);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [dirtyProfile, setDirtyProfile] = useState(false);
  const [photoVersion, setPhotoVersion] = useState(1);
  const [deleteCareerId, setDeleteCareerId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingCareer, setSavingCareer] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [references, setReferences] = useState<ReferenceRow[]>([]);
  const [refDraft, setRefDraft] = useState({ name: "", role: "", url: "" });
  const [savingRef, setSavingRef] = useState(false);
  const [deleteRefId, setDeleteRefId] = useState<string | null>(null);

  const careers = useMemo(() => {
    const list = [...(profile?.careers ?? [])];
    list.sort((a, b) => a.sortOrder - b.sortOrder);
    return list;
  }, [profile?.careers]);

  const parsedSkillChips = useMemo(
    () =>
      skillsText
        .split(/[,\n;]+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 30),
    [skillsText],
  );

  async function refresh() {
    const [res, refRes] = await Promise.all([
      fetch("/api/profile"),
      fetch("/api/references"),
    ]);
    if (!res.ok) throw new Error("Profil laden fehlgeschlagen");
    const data = (await res.json()) as Profile;
    setProfile(data);
    setSkillsText((data.skills ?? []).join(", "));
    setDirtyProfile(false);
    if (refRes.ok) {
      const refData = await refRes.json().catch(() => ({}));
      setReferences(refData.items ?? []);
    }
  }

  useEffect(() => {
    void refresh().catch((e) => setError(String(e.message ?? e)));
  }, []);

  useEffect(() => {
    if (!dirtyProfile) return;
    function onBeforeUnload(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirtyProfile]);

  function updateProfileField<K extends keyof Profile>(key: K, val: Profile[K]) {
    setProfile((prev) => (prev ? { ...prev, [key]: val } : prev));
    setDirtyProfile(true);
  }

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setSavingProfile(true);
    setError(null);
    setNotice(null);
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        firstName: profile.firstName,
        lastName: profile.lastName,
        headline: profile.headline ?? "",
        claimQuote: profile.claimQuote ?? "",
        skills: skillsText,
        phone: profile.phone ?? "",
        city: profile.city ?? "",
        street: profile.street ?? "",
        postalCode: profile.postalCode ?? "",
        country: profile.country ?? "",
        linkedinUrl: profile.linkedinUrl ?? "",
        websiteUrl: profile.websiteUrl ?? "",
        shortBio: profile.shortBio ?? "",
        miniBio: profile.miniBio ?? "",
      }),
    });
    const data = await res.json().catch(() => ({}));
    setSavingProfile(false);
    if (!res.ok) {
      setError(data.error ?? "Speichern fehlgeschlagen");
      return;
    }
    setProfile(data as Profile);
    setSkillsText(((data as Profile).skills ?? []).join(", "));
    setDirtyProfile(false);
    setNotice("Profildaten gespeichert. Hinweis: Für die öffentliche Mappe anschließend aktualisieren.");
  }

  function startEdit(c: CareerPublic) {
    setEditingId(c.id);
    setFormOpen(true);
    setCareer({
      kind: c.kind,
      employer: c.employer,
      position: c.position,
      location: c.location ?? "",
      startDate: c.startDate,
      endDate: c.endDate ?? "",
      description: c.description ?? "",
      featured: c.featured,
      isHighestDegree: c.isHighestDegree,
      isCurrent: c.isCurrent,
    });
  }

  function cancelEdit() {
    setEditingId(null);
    setFormOpen(false);
    setCareer(emptyCareer);
  }

  async function saveCareer(e: FormEvent) {
    e.preventDefault();
    setSavingCareer(true);
    setError(null);
    setNotice(null);
    const payload = {
      ...career,
      endDate: career.isCurrent ? null : career.endDate || null,
      isHighestDegree: career.kind === "education" && career.isHighestDegree,
    };
    const res = editingId
      ? await fetch(`/api/career/${editingId}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        })
      : await fetch("/api/career", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
    const data = await res.json().catch(() => ({}));
    setSavingCareer(false);
    if (!res.ok) {
      setError(data.error ?? "Station speichern fehlgeschlagen");
      return;
    }
    cancelEdit();
    await refresh();
    setNotice(editingId ? "Station aktualisiert." : "Station hinzugefügt.");
  }

  async function confirmRemoveCareer() {
    if (!deleteCareerId) return;
    setSavingCareer(true);
    setError(null);
    const res = await fetch(`/api/career/${deleteCareerId}`, { method: "DELETE" });
    setSavingCareer(false);
    if (!res.ok) {
      setError("Löschen fehlgeschlagen");
      setDeleteCareerId(null);
      return;
    }
    if (editingId === deleteCareerId) cancelEdit();
    setDeleteCareerId(null);
    await refresh();
    setNotice("Station entfernt.");
  }

  async function moveCareer(id: string, dir: -1 | 1) {
    const ids = careers.map((c) => c.id);
    const idx = ids.indexOf(id);
    const swap = idx + dir;
    if (idx < 0 || swap < 0 || swap >= ids.length) return;
    const next = [...ids];
    const tmp = next[idx]!;
    next[idx] = next[swap]!;
    next[swap] = tmp;
    setSavingCareer(true);
    const res = await fetch("/api/career", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ordered_ids: next }),
    });
    const data = await res.json().catch(() => ({}));
    setSavingCareer(false);
    if (!res.ok) {
      setError(data.error ?? "Sortierung fehlgeschlagen");
      return;
    }
    if (profile) setProfile({ ...profile, careers: data.items });
  }

  async function toggleFlag(c: CareerPublic, field: "featured" | "isHighestDegree") {
    setSavingCareer(true);
    const body =
      field === "featured"
        ? { featured: !c.featured }
        : { kind: c.kind, isHighestDegree: !c.isHighestDegree };
    const res = await fetch(`/api/career/${c.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    setSavingCareer(false);
    if (!res.ok) {
      setError("Aktualisieren fehlgeschlagen");
      return;
    }
    await refresh();
  }

  async function onPhoto(file: File | null) {
    if (!file) return;
    setUploadingPhoto(true);
    setError(null);
    setNotice(null);
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/media/photo", { method: "POST", body: fd });
    const data = await res.json().catch(() => ({}));
    setUploadingPhoto(false);
    if (!res.ok) {
      setError(data.error ?? "Foto-Upload fehlgeschlagen");
      return;
    }
    setPhotoVersion((v) => v + 1);
    await refresh();
    setNotice("Bewerbungsfoto aktualisiert.");
  }

  async function addReference() {
    setSavingRef(true);
    setError(null);
    setNotice(null);
    const res = await fetch("/api/references", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(refDraft),
    });
    const data = await res.json().catch(() => ({}));
    setSavingRef(false);
    if (!res.ok) {
      setError(data.error ?? "Referenz konnte nicht angelegt werden");
      return;
    }
    setRefDraft({ name: "", role: "", url: "" });
    await refresh();
    setNotice("Referenz hinzugefügt.");
  }

  async function uploadRefLogo(id: string, file: File) {
    setSavingRef(true);
    setError(null);
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch(`/api/references/${id}/logo`, {
      method: "POST",
      body: fd,
    });
    const data = await res.json().catch(() => ({}));
    setSavingRef(false);
    if (!res.ok) {
      setError(data.error ?? "Logo-Upload fehlgeschlagen");
      return;
    }
    await refresh();
    setNotice("Logo gespeichert.");
  }

  async function confirmRemoveReference() {
    if (!deleteRefId) return;
    setSavingRef(true);
    setError(null);
    const res = await fetch(`/api/references/${deleteRefId}`, {
      method: "DELETE",
    });
    setSavingRef(false);
    setDeleteRefId(null);
    if (!res.ok) {
      setError("Löschen fehlgeschlagen");
      return;
    }
    await refresh();
    setNotice("Referenz entfernt.");
  }

  async function deletePhoto() {
    setUploadingPhoto(true);
    setError(null);
    const res = await fetch("/api/media/photo", { method: "DELETE" });
    setUploadingPhoto(false);
    if (!res.ok) {
      setError("Foto konnte nicht entfernt werden");
      return;
    }
    setPhotoVersion((v) => v + 1);
    await refresh();
    setNotice("Bewerbungsfoto entfernt.");
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        {error ? <StatusBanner tone="danger" message={error} /> : null}
        <Skeleton className="h-16 w-1/2" />
        <Skeleton className="h-72 w-full" />
        <Skeleton className="h-56 w-full" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <PageHeader
        eyebrow="Profil"
        title={`${profile.firstName} ${profile.lastName}`}
        tip="Basis für Mappe und Druckkarten. Änderungen greifen nach erneutem Veröffentlichen bzw. neuer Serie."
        description="Stammdaten, Foto, Video, Kompetenzen und Werdegang für Mappe und Druckkarten. Das QR-Design stellen Sie unter Druckkarten ein."
      />

      {error ? (
        <StatusBanner tone="danger" message={error} onDismiss={() => setError(null)} />
      ) : null}
      {notice ? (
        <StatusBanner tone="success" message={notice} onDismiss={() => setNotice(null)} />
      ) : null}

      <Card
        title="Persönliche Daten & Positionierung"
        tip="Name, Kontakt, Headline und Kurzbio für Mappe, vCard und Druckkarten."
        description={
          dirtyProfile
            ? "Es gibt ungespeicherte Änderungen."
            : "Diese Angaben erscheinen in Ihrer Bewerbungsmappe, in der vCard und auf Druckkarten."
        }
      >
        <form onSubmit={(e) => void saveProfile(e)} className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-[140px_minmax(0,1fr)] sm:items-start">
            <div className="space-y-2">
              {profile.has_photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`/api/media/photo?v=${photoVersion}`}
                  alt={`Bewerbungsfoto ${profile.firstName} ${profile.lastName}`}
                  className="aspect-square w-full rounded-[var(--r-md)] border border-border object-cover"
                />
              ) : (
                <div className="flex aspect-square items-center justify-center rounded-[var(--r-md)] border border-dashed border-border bg-surface-2 text-xs text-muted">
                  Kein Foto
                </div>
              )}
              <label className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-full border border-border px-3 text-xs font-medium text-text transition hover:border-accent">
                {uploadingPhoto ? "Lädt…" : profile.has_photo ? "Foto ersetzen" : "Foto wählen"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0] ?? null;
                    e.target.value = "";
                    void onPhoto(f);
                  }}
                />
              </label>
              {profile.has_photo ? (
                <button
                  type="button"
                  disabled={uploadingPhoto}
                  onClick={() => void deletePhoto()}
                  className="w-full py-1 text-center text-xs text-danger underline-offset-2 hover:underline"
                >
                  Foto entfernen
                </button>
              ) : null}
            </div>

            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  label="Vorname"
                  required
                  value={profile.firstName}
                  onChange={(e) => updateProfileField("firstName", e.target.value)}
                />
                <Input
                  label="Nachname"
                  required
                  value={profile.lastName}
                  onChange={(e) => updateProfileField("lastName", e.target.value)}
                />
              </div>

              <Input
                label="Positionierung / Slogan"
                tip="Kopf der Mappe und Unterzeile auf Druckkarten."
                placeholder="z. B. Projektleitung · Digitale Produkte & Eventproduktion"
                hint="Erscheint prominent im Kopf Ihrer Mappe und unter dem Namen auf Druckkarten."
                value={profile.headline ?? ""}
                onChange={(e) => updateProfileField("headline", e.target.value)}
              />

              <Textarea
                label="Kurzbio"
                tip="Längerer Text nur in der Mappe. Absätze mit Leerzeile trennen."
                hint="Für die Bewerbungsmappe. Absätze mit Leerzeile trennen."
                value={profile.shortBio ?? ""}
                onChange={(e) => updateProfileField("shortBio", e.target.value)}
              />

              <Textarea
                label="Was macht mich aus (Mini-Bio)"
                tip="Nur Druckkarten. Kurz halten: Visitenkarte ~90 Zeichen."
                hint="Nur für Druckkarten – 1–3 Sätze. Visitenkarte ~90 Zeichen, A6/A5 etwas länger."
                value={profile.miniBio ?? ""}
                onChange={(e) => updateProfileField("miniBio", e.target.value)}
              />

              <Input
                label="Persönliches Leitmotiv / Zitat (optional)"
                tip="Optional; Editorial-Layout hebt das Zitat hervor."
                placeholder="z. B. Strategie entfaltet ihren Wert erst in der Umsetzung."
                hint="Wird in der Editorial-Vorlage hervorgehoben dargestellt."
                value={profile.claimQuote ?? ""}
                onChange={(e) => updateProfileField("claimQuote", e.target.value)}
              />

              <div>
                <Input
                  label="Kompetenzen / Skills (kommagetrennt)"
                  tip="Kommagetrennt. Erscheinen als Chips in Mappe und auf Druckkarten."
                  placeholder="z. B. Projektmanagement, Konzeption, React, Moderation, Kundenberatung"
                  value={skillsText}
                  onChange={(e) => {
                    setSkillsText(e.target.value);
                    setDirtyProfile(true);
                  }}
                />
                {parsedSkillChips.length > 0 ? (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {parsedSkillChips.map((s) => (
                      <span
                        key={s}
                        className="rounded-full border border-border bg-surface-2 px-2.5 py-0.5 text-xs text-text"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>

              <div className="grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
                <Input
                  label="Telefon"
                  type="tel"
                  placeholder="+49 170 1234567"
                  value={profile.phone ?? ""}
                  onChange={(e) => updateProfileField("phone", e.target.value)}
                />
                <Input
                  label="Stadt"
                  placeholder="Berlin"
                  value={profile.city ?? ""}
                  onChange={(e) => updateProfileField("city", e.target.value)}
                />
                <Input
                  label="Straße & Hausnummer (für vCard, optional)"
                  value={profile.street ?? ""}
                  onChange={(e) => updateProfileField("street", e.target.value)}
                />
                <div className="grid grid-cols-[110px_1fr] gap-2">
                  <Input
                    label="PLZ"
                    value={profile.postalCode ?? ""}
                    onChange={(e) => updateProfileField("postalCode", e.target.value)}
                  />
                  <Input
                    label="Land"
                    placeholder="Deutschland"
                    value={profile.country ?? ""}
                    onChange={(e) => updateProfileField("country", e.target.value)}
                  />
                </div>
                <Input
                  label="LinkedIn-URL"
                  type="url"
                  placeholder="https://linkedin.com/in/..."
                  value={profile.linkedinUrl ?? ""}
                  onChange={(e) => updateProfileField("linkedinUrl", e.target.value)}
                />
                <Input
                  label="Website / Portfolio-URL"
                  type="url"
                  placeholder="https://..."
                  value={profile.websiteUrl ?? ""}
                  onChange={(e) => updateProfileField("websiteUrl", e.target.value)}
                />
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button type="submit" disabled={savingProfile}>
                  {savingProfile ? "Speichert…" : "Profil speichern"}
                </Button>
                {dirtyProfile ? (
                  <span className="text-xs text-muted">Ungespeicherte Änderungen</span>
                ) : null}
              </div>
            </div>
          </div>
        </form>
      </Card>

      <Card
        tip="Nur in der öffentlichen Mappe. Name, Rolle, Link und optional Logo."
        title="Referenzen"
        description="Empfehlungen mit optionalem Link und Logo – erscheinen in der öffentlichen Mappe, nicht auf Druckkarten."
      >
        <div className="space-y-4">
          {references.length ? (
            <ul className="space-y-3">
              {references.map((r) => (
                <li
                  key={r.id}
                  className="flex flex-wrap items-center gap-3 rounded-[var(--r-md)] border border-border p-3"
                >
                  {r.has_logo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`/api/references/${r.id}/logo`}
                      alt=""
                      className="h-12 w-12 rounded object-contain bg-surface-2"
                    />
                  ) : (
                    <span className="grid h-12 w-12 place-items-center rounded bg-accent/20 text-sm font-bold">
                      {r.name.charAt(0).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-text">{r.name}</p>
                    {r.role ? <p className="text-sm text-muted">{r.role}</p> : null}
                    {r.url ? (
                      <a
                        href={r.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-accent underline-offset-2 hover:underline"
                      >
                        Link öffnen ↗
                      </a>
                    ) : null}
                  </div>
                  <label className="cursor-pointer text-xs text-accent underline-offset-2 hover:underline">
                    Logo
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = "";
                        if (f) void uploadRefLogo(r.id, f);
                      }}
                    />
                  </label>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setDeleteRefId(r.id)}
                  >
                    Löschen
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">Noch keine Referenzen hinterlegt.</p>
          )}

          <form
            className="grid gap-3 border-t border-border pt-4 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              void addReference();
            }}
          >
            <Input
              label="Name"
              required
              value={refDraft.name}
              onChange={(e) => setRefDraft({ ...refDraft, name: e.target.value })}
            />
            <Input
              label="Rolle / Firma"
              value={refDraft.role}
              onChange={(e) => setRefDraft({ ...refDraft, role: e.target.value })}
            />
            <Input
              label="URL (optional)"
              type="url"
              className="sm:col-span-2"
              placeholder="https://..."
              value={refDraft.url}
              onChange={(e) => setRefDraft({ ...refDraft, url: e.target.value })}
            />
            <div className="sm:col-span-2">
              <Button type="submit" disabled={savingRef || !refDraft.name.trim()}>
                {savingRef ? "Speichert…" : "Referenz hinzufügen"}
              </Button>
            </div>
          </form>
        </div>
      </Card>

      <ProfileVideoSection
        onNotice={(msg) => {
          setError(null);
          setNotice(msg);
        }}
        onError={(msg) => {
          setNotice(null);
          setError(msg);
        }}
      />

      <Card
        tip="Beruf, Bildung, Projekte. Featured und höchster Abschluss steuern Hervorhebung und Druckkarten-Fakten."
        title="Werdegang"
        description="Reihenfolge entspricht der Darstellung in Ihrer Mappe. Schwerpunkt und höchsten Abschluss hervorheben."
      >
        <ul className="divide-y divide-border">
          {careers.map((c, index) => (
            <li key={c.id} className="flex gap-3 py-4 first:pt-0 last:pb-0">
              <div className="flex flex-col gap-1.5 pt-0.5">
                <button
                  type="button"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-border text-sm text-text transition hover:border-accent disabled:opacity-30"
                  disabled={savingCareer || index === 0}
                  onClick={() => void moveCareer(c.id, -1)}
                  aria-label="Station nach oben"
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-border text-sm text-text transition hover:border-accent disabled:opacity-30"
                  disabled={savingCareer || index === careers.length - 1}
                  onClick={() => void moveCareer(c.id, 1)}
                  aria-label="Station nach unten"
                >
                  ↓
                </button>
              </div>

              <div className="min-w-0 flex-1">
                <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full border border-border bg-surface-2 px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wide text-text">
                    {CAREER_KIND_LABELS[c.kind]}
                  </span>
                  {c.featured ? (
                    <span className="rounded-full border border-accent/40 bg-accent/15 px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wide text-text">
                      Schwerpunkt
                    </span>
                  ) : null}
                  {c.isHighestDegree ? (
                    <span className="rounded-full border border-accent/40 bg-accent/15 px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wide text-text">
                      Höchster Abschluss
                    </span>
                  ) : null}
                </div>
                <p className="font-display text-[length:var(--fs-base)] font-semibold leading-snug">
                  {c.position}
                </p>
                <p className="mt-0.5 text-sm text-muted">
                  {c.employer}
                  {c.location ? ` · ${c.location}` : ""}
                  {c.startDate ? ` · ${c.startDate}` : ""}
                  {c.isCurrent ? " – heute" : c.endDate ? ` – ${c.endDate}` : ""}
                </p>
                {c.description ? (
                  <p className="mt-2 line-clamp-2 text-sm text-muted">
                    {c.description}
                  </p>
                ) : null}

                <div className="mt-3 flex flex-wrap gap-3">
                  <button
                    type="button"
                    className="text-xs text-muted underline-offset-2 hover:text-text hover:underline"
                    disabled={savingCareer}
                    onClick={() => void toggleFlag(c, "featured")}
                  >
                    {c.featured ? "Schwerpunkt entfernen" : "Als Schwerpunkt"}
                  </button>
                  {c.kind === "education" ? (
                    <button
                      type="button"
                      className="text-xs text-muted underline-offset-2 hover:text-text hover:underline"
                      disabled={savingCareer}
                      onClick={() => void toggleFlag(c, "isHighestDegree")}
                    >
                      {c.isHighestDegree
                        ? "Abschluss-Markierung entfernen"
                        : "Höchster Abschluss"}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="text-xs text-muted underline-offset-2 hover:text-text hover:underline"
                    disabled={savingCareer}
                    onClick={() => startEdit(c)}
                  >
                    Bearbeiten
                  </button>
                  <button
                    type="button"
                    className="text-xs text-danger underline-offset-2 hover:underline"
                    disabled={savingCareer}
                    onClick={() => setDeleteCareerId(c.id)}
                  >
                    Löschen
                  </button>
                </div>
              </div>
            </li>
          ))}
          {careers.length === 0 ? (
            <li className="py-2 text-sm text-muted">Noch keine Stationen hinterlegt.</li>
          ) : null}
        </ul>

        {!formOpen ? (
          <div className="mt-4 border-t border-border pt-4">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setEditingId(null);
                setCareer(emptyCareer);
                setFormOpen(true);
              }}
            >
              Station hinzufügen
            </Button>
          </div>
        ) : (
          <form
            onSubmit={(e) => void saveCareer(e)}
            className="mt-4 space-y-3 border-t border-border pt-4"
          >
            <p className="font-medium">
              {editingId ? "Station bearbeiten" : "Neue Station"}
            </p>
            <div className="flex flex-wrap gap-2">
              {CAREER_KINDS.map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() =>
                    setCareer({
                      ...career,
                      kind: k,
                      isHighestDegree:
                        k === "education" ? career.isHighestDegree : false,
                    })
                  }
                  className={`h-11 rounded-full border px-4 text-sm transition ${
                    career.kind === k
                      ? "border-accent bg-accent/15 text-text"
                      : "border-border text-muted hover:border-accent"
                  }`}
                >
                  {CAREER_KIND_LABELS[k]}
                </button>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label={
                  career.kind === "education"
                    ? "Institution"
                    : "Arbeitgeber / Kontext"
                }
                required
                value={career.employer}
                onChange={(e) =>
                  setCareer({ ...career, employer: e.target.value })
                }
              />
              <Input
                label={
                  career.kind === "education"
                    ? "Abschluss / Studium"
                    : "Position / Rolle"
                }
                required
                value={career.position}
                onChange={(e) =>
                  setCareer({ ...career, position: e.target.value })
                }
              />
              <Input
                label="Ort (optional)"
                placeholder="z. B. Berlin / Remote"
                value={career.location}
                onChange={(e) =>
                  setCareer({ ...career, location: e.target.value })
                }
              />
              <div className="grid grid-cols-2 gap-2">
                <Input
                  label="Start"
                  type="month"
                  required
                  value={career.startDate.slice(0, 7)}
                  onChange={(e) =>
                    setCareer({ ...career, startDate: e.target.value })
                  }
                />
                <Input
                  label="Ende"
                  type="month"
                  disabled={career.isCurrent}
                  value={career.isCurrent ? "" : career.endDate.slice(0, 7)}
                  onChange={(e) =>
                    setCareer({ ...career, endDate: e.target.value })
                  }
                />
              </div>
            </div>
            <Textarea
              label="Beschreibung"
              value={career.description}
              onChange={(e) =>
                setCareer({ ...career, description: e.target.value })
              }
            />
            <div className="flex flex-wrap gap-5 text-sm">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={career.featured}
                  onChange={(e) =>
                    setCareer({ ...career, featured: e.target.checked })
                  }
                />
                Schwerpunkt
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={career.isCurrent}
                  onChange={(e) =>
                    setCareer({
                      ...career,
                      isCurrent: e.target.checked,
                      endDate: e.target.checked ? "" : career.endDate,
                    })
                  }
                />
                Aktuell (bis heute)
              </label>
              {career.kind === "education" ? (
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={career.isHighestDegree}
                    onChange={(e) =>
                      setCareer({
                        ...career,
                        isHighestDegree: e.target.checked,
                      })
                    }
                  />
                  Höchster Abschluss
                </label>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={savingCareer}>
                {savingCareer ? "Speichert…" : editingId ? "Speichern" : "Hinzufügen"}
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={savingCareer}
                onClick={cancelEdit}
              >
                Abbrechen
              </Button>
            </div>
          </form>
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(deleteCareerId)}
        title="Station wirklich löschen?"
        message="Diese Station wird aus Ihrem Profil entfernt. Nach dem nächsten Mappe-Update verschwindet sie auch öffentlich."
        confirmLabel="Löschen"
        danger
        busy={savingCareer}
        onConfirm={() => void confirmRemoveCareer()}
        onCancel={() => setDeleteCareerId(null)}
      />
      <ConfirmDialog
        open={Boolean(deleteRefId)}
        title="Referenz wirklich löschen?"
        message="Die Referenz und ihr Logo werden entfernt. Nach dem nächsten Mappe-Update verschwindet sie auch öffentlich."
        confirmLabel="Löschen"
        danger
        busy={savingRef}
        onConfirm={() => void confirmRemoveReference()}
        onCancel={() => setDeleteRefId(null)}
      />
    </div>
  );
}
