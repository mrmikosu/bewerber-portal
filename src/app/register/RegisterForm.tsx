"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { BrandLogo } from "@/components/BrandLogo";
import { Button, Card, Input } from "@/components/ui";

export function RegisterForm() {
  const [form, setForm] = useState({
    email: "",
    password: "",
    display_name: "",
    first_name: "",
    last_name: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [verifyUrl, setVerifyUrl] = useState<string | null>(null);
  const [registered, setRegistered] = useState(false);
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
    setRegistered(true);
    setVerifyUrl(typeof data.verify_url === "string" ? data.verify_url : null);
  }

  if (registered) {
    return (
      <main id="inhalt" className="container flex min-h-screen max-w-md items-center py-[var(--s-6)]">
        <Card
          title="E-Mail bestätigen"
          description="Bitte öffnen Sie den Bestätigungslink, um Ihr Konto zu aktivieren."
          className="w-full"
        >
          {verifyUrl ? (
            <a className="break-all text-sm text-accent hover:underline" href={verifyUrl}>
              {verifyUrl}
            </a>
          ) : (
            <p className="text-sm text-muted">
              Falls eine Bestätigungs-E-Mail eingerichtet ist, finden Sie den Link dort.
              Andernfalls wenden Sie sich an die Administration.
            </p>
          )}
          <p className="mt-4 text-sm text-muted">
            Danach{" "}
            <Link className="text-accent underline-offset-2 hover:underline" href="/login">
              anmelden
            </Link>
            .
          </p>
        </Card>
      </main>
    );
  }

  return (
    <main id="inhalt" className="container flex min-h-screen max-w-md items-center py-[var(--s-6)]">
      <div className="w-full space-y-6">
        <BrandLogo href="/" layout="compact" />
        <Card title="Registrieren" description="Passwort mindestens 12 Zeichen" className="w-full">
        <form onSubmit={(e) => void onSubmit(e)} className="space-y-3">
          {error ? (
            <p className="text-sm text-danger" role="alert">
              {error}
            </p>
          ) : null}
          <Input
            label="Anzeigename"
            required
            value={form.display_name}
            onChange={(e) => setForm({ ...form, display_name: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Vorname"
              required
              value={form.first_name}
              onChange={(e) => setForm({ ...form, first_name: e.target.value })}
            />
            <Input
              label="Nachname"
              required
              value={form.last_name}
              onChange={(e) => setForm({ ...form, last_name: e.target.value })}
            />
          </div>
          <Input
            label="E-Mail"
            type="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
          <Input
            label="Passwort"
            type="password"
            required
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
          <Button type="submit" disabled={busy} className="w-full">
            {busy ? "…" : "Konto erstellen"}
          </Button>
        </form>
        <p className="mt-4 text-sm text-muted">
          Schon registriert?{" "}
          <Link className="text-accent underline-offset-2 hover:underline" href="/login">
            Anmelden
          </Link>
        </p>
      </Card>
      </div>
    </main>
  );
}
