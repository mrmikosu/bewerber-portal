"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { Button, Card, Input } from "@/components/ui";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    setBusy(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Login fehlgeschlagen");
      return;
    }
    router.push("/app/profil");
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md items-center px-4">
      <Card title="Anmelden" description="Zugang zu Ihrer Bewerbungsmappe">
        <form onSubmit={(e) => void onSubmit(e)} className="space-y-4">
          {error ? <p className="text-sm text-red-300">{error}</p> : null}
          <Input label="E-Mail" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <Input label="Passwort" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          <Button type="submit" disabled={busy} className="w-full">
            {busy ? "…" : "Anmelden"}
          </Button>
        </form>
        <p className="mt-4 text-sm text-muted">
          Noch kein Konto? <Link className="text-accent" href="/register">Registrieren</Link>
        </p>
      </Card>
    </main>
  );
}
