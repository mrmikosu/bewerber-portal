"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { Button, Card, Input } from "@/components/ui";

export default function RegisterPage() {
  const [form, setForm] = useState({
    email: "",
    password: "",
    display_name: "",
    first_name: "",
    last_name: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [verifyUrl, setVerifyUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Registrierung fehlgeschlagen");
      return;
    }
    setVerifyUrl(data.verify_url ?? null);
  }

  if (verifyUrl) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md items-center px-4">
        <Card title="E-Mail bestätigen" description="Dev-Modus: Link direkt nutzbar">
          <a className="break-all text-sm text-accent hover:underline" href={verifyUrl}>
            {verifyUrl}
          </a>
          <p className="mt-4 text-sm text-muted">
            Danach <Link className="text-accent" href="/login">anmelden</Link>.
          </p>
        </Card>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md items-center px-4 py-10">
      <Card title="Registrieren" description="Passwort mindestens 12 Zeichen">
        <form onSubmit={(e) => void onSubmit(e)} className="space-y-3">
          {error ? <p className="text-sm text-red-300">{error}</p> : null}
          <Input label="Anzeigename" required value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Vorname" required value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} />
            <Input label="Nachname" required value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} />
          </div>
          <Input label="E-Mail" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <Input label="Passwort" type="password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          <Button type="submit" disabled={busy} className="w-full">
            {busy ? "…" : "Konto erstellen"}
          </Button>
        </form>
        <p className="mt-4 text-sm text-muted">
          Schon registriert? <Link className="text-accent" href="/login">Anmelden</Link>
        </p>
      </Card>
    </main>
  );
}
