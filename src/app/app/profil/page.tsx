"use client";

import { FormEvent, useEffect, useState } from "react";
import { Button, Card, Input, Textarea } from "@/components/ui";

type Profile = {
  id: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  city?: string | null;
  shortBio?: string | null;
  careers?: Array<{
    id: string;
    employer: string;
    position: string;
    startDate: string;
    description?: string | null;
  }>;
};

export default function ProfilPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [career, setCareer] = useState({ employer: "", position: "", startDate: "", description: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function refresh() {
    const res = await fetch("/api/profile");
    if (!res.ok) throw new Error("Profil laden fehlgeschlagen");
    setProfile(await res.json());
  }

  useEffect(() => {
    void refresh().catch((e) => setError(String(e.message ?? e)));
  }, []);

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setBusy(true);
    setError(null);
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(profile),
    });
    setBusy(false);
    if (!res.ok) {
      setError("Speichern fehlgeschlagen");
      return;
    }
    setProfile(await res.json());
  }

  async function addCareer(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await fetch("/api/career", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(career),
    });
    setBusy(false);
    if (!res.ok) {
      setError("Karriere-Eintrag fehlgeschlagen");
      return;
    }
    setCareer({ employer: "", position: "", startDate: "", description: "" });
    await refresh();
  }

  async function onPhoto(file: File | null) {
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/media/photo", { method: "POST", body: fd });
    if (!res.ok) setError("Foto-Upload fehlgeschlagen");
    else await refresh();
  }

  if (!profile) {
    return <p className="text-muted">{error ?? "Laden…"}</p>;
  }

  return (
    <div className="space-y-6">
      {error ? <p className="text-sm text-red-300">{error}</p> : null}
      <Card title="Persönliche Daten" description="Diese Angaben fließen in Ihre Mappe.">
        <form onSubmit={(e) => void saveProfile(e)} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Vorname" value={profile.firstName} onChange={(e) => setProfile({ ...profile, firstName: e.target.value })} />
            <Input label="Nachname" value={profile.lastName} onChange={(e) => setProfile({ ...profile, lastName: e.target.value })} />
            <Input label="Telefon" value={profile.phone ?? ""} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} />
            <Input label="Stadt" value={profile.city ?? ""} onChange={(e) => setProfile({ ...profile, city: e.target.value })} />
          </div>
          <Textarea label="Kurzbio" value={profile.shortBio ?? ""} onChange={(e) => setProfile({ ...profile, shortBio: e.target.value })} />
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={busy}>{busy ? "…" : "Speichern"}</Button>
            <label className="cursor-pointer rounded-md border border-white/10 px-3 py-2 text-sm text-muted hover:text-text">
              Foto hochladen
              <input type="file" accept="image/*" className="hidden" onChange={(e) => void onPhoto(e.target.files?.[0] ?? null)} />
            </label>
          </div>
        </form>
      </Card>

      <Card title="Berufserfahrung">
        <ul className="mb-4 space-y-2">
          {(profile.careers ?? []).map((c) => (
            <li key={c.id} className="rounded-md border border-white/5 px-3 py-2 text-sm">
              <strong>{c.position}</strong> · {c.employer}
              <span className="text-muted"> · ab {c.startDate}</span>
            </li>
          ))}
        </ul>
        <form onSubmit={(e) => void addCareer(e)} className="grid gap-3 sm:grid-cols-2">
          <Input label="Arbeitgeber" required value={career.employer} onChange={(e) => setCareer({ ...career, employer: e.target.value })} />
          <Input label="Position" required value={career.position} onChange={(e) => setCareer({ ...career, position: e.target.value })} />
          <Input label="Start (YYYY-MM-DD)" required value={career.startDate} onChange={(e) => setCareer({ ...career, startDate: e.target.value })} />
          <Input label="Beschreibung" value={career.description} onChange={(e) => setCareer({ ...career, description: e.target.value })} />
          <Button type="submit" disabled={busy}>Eintrag hinzufügen</Button>
        </form>
      </Card>
    </div>
  );
}
