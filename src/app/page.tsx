import Link from "next/link";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-6 py-16">
      <p className="mb-3 text-xs font-medium uppercase tracking-[0.2em] text-accent">
        Bewerber-Portal
      </p>
      <h1 className="font-[family-name:var(--font-source)] text-5xl leading-tight text-text md:text-6xl">
        Ihre Online-Bewerbungsmappe
      </h1>
      <p className="mt-5 max-w-xl text-lg text-muted">
        Profil pflegen, Mappe veröffentlichen, Kurzinfos mit QR drucken und sehen,
        wer wie lange reingeschaut hat.
      </p>
      <div className="mt-10 flex flex-wrap gap-3">
        <Link
          href="/register"
          className="rounded-md bg-accent px-5 py-2.5 text-sm font-semibold text-ink hover:brightness-110"
        >
          Konto erstellen
        </Link>
        <Link
          href="/login"
          className="rounded-md border border-white/10 bg-panel px-5 py-2.5 text-sm text-text hover:border-accent/40"
        >
          Anmelden
        </Link>
      </div>
    </main>
  );
}
