"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Button, Card } from "@/components/ui";

function VerifyInner() {
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const [msg, setMsg] = useState("Verifiziere…");
  const [ok, setOk] = useState(false);

  useEffect(() => {
    if (!token) {
      setMsg("Kein Token in der URL.");
      return;
    }
    void (async () => {
      const res = await fetch(`/api/auth/verify?token=${encodeURIComponent(token)}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg(data.error ?? "Verifizierung fehlgeschlagen");
        return;
      }
      setOk(true);
      setMsg(
        data.status === "already_verified"
          ? "Bereits verifiziert."
          : "E-Mail bestätigt. Sie können sich anmelden.",
      );
    })();
  }, [token]);

  return (
    <Card title="E-Mail-Verifizierung">
      <p className={`text-sm ${ok ? "text-accent" : "text-muted"}`}>{msg}</p>
      {ok ? (
        <Link href="/login" className="mt-4 inline-block">
          <Button>Zur Anmeldung</Button>
        </Link>
      ) : null}
    </Card>
  );
}

export default function VerifyPage() {
  return (
    <main id="inhalt" className="container flex min-h-screen max-w-md items-center py-[var(--s-6)]">
      <Suspense fallback={<p className="text-muted">Laden…</p>}>
        <VerifyInner />
      </Suspense>
    </main>
  );
}
