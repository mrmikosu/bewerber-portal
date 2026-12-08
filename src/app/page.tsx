import Link from "next/link";
import { BrandLogo } from "@/components/BrandLogo";
import { SiteFooter } from "@/components/SiteFooter";
import { AUTH_CLOSED_MESSAGE, AUTH_LOGIN_ENABLED, AUTH_REGISTER_ENABLED } from "@/lib/auth-access";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <main
        id="inhalt"
        className="container flex flex-1 flex-col justify-center py-[var(--s-7)] md:py-[var(--s-8)]"
      >
        <BrandLogo href="/" layout="stacked" className="mb-[var(--s-4)]" />
        <h1 className="sr-only">Mappenwerk</h1>
        <p className="prose-measure max-w-[28ch] text-[length:var(--fs-h3)] font-medium text-text">
          Digitale Bewerbungsmappe mit messbaren Druckkarten
        </p>
        <p className="prose-measure mt-[var(--s-3)] text-[length:var(--fs-lg)] text-muted">
          Profil pflegen, Mappe veröffentlichen, Druckkarten mit QR drucken und sehen,
          wer wie lange reingeschaut hat.
        </p>
        {AUTH_LOGIN_ENABLED ? (
          <div className="mt-[var(--s-6)] flex flex-wrap gap-3">
            <Link
              href="/login"
              className="inline-flex h-11 items-center rounded-full bg-accent px-6 text-sm font-semibold text-on-accent transition hover:brightness-110"
            >
              Anmelden
            </Link>
            {AUTH_REGISTER_ENABLED ? (
              <Link
                href="/register"
                className="inline-flex h-11 items-center rounded-full border border-border px-6 text-sm font-semibold text-text transition hover:border-accent"
              >
                Registrieren
              </Link>
            ) : null}
          </div>
        ) : (
          <p className="mt-[var(--s-6)] text-sm text-muted">
            {AUTH_CLOSED_MESSAGE}
          </p>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
