"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { BrandLogo } from "@/components/BrandLogo";
import { Button, Card, Input } from "@/components/ui";

export function LoginForm() {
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
    router.push("/app");
  }

  return (
    <main id="inhalt" className="container flex min-h-screen max-w-md items-center py-[var(--s-6)]">
      <div className="w-full space-y-6">
        <BrandLogo href="/" layout="compact" />
        <Card
          title="Anmelden"
          tip="Zugang zum Bewerber-Portal. Registrierung ist derzeit geschlossen."
          description="Zugang zu Ihrer Bewerbungsmappe"
          className="w-full"
        >
        <form onSubmit={(e) => void onSubmit(e)} className="space-y-4">
          {error ? (
            <p className="text-sm text-danger" role="alert">
              {error}
            </p>
          ) : null}
          <Input
            label="E-Mail"
            tip="Die E-Mail-Adresse Ihres Kontos."
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            label="Passwort"
            tip="Mindestens 12 Zeichen. Ändern unter Einstellungen."
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Button type="submit" disabled={busy} className="w-full">
            {busy ? "…" : "Anmelden"}
          </Button>
        </form>
      </Card>
      </div>
    </main>
  );
}
