import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";
import { LEGAL, legalAddressLines } from "@/lib/legal";

export default function ImpressumPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <main id="inhalt" className="container flex-1 py-[var(--s-7)]">
        <p className="label-meta mb-[var(--s-3)] text-accent">Rechtliches</p>
        <h1 className="font-display text-[length:var(--fs-h2)]">Impressum</h1>
        <p className="prose-measure mt-2 text-sm text-muted">
          Angaben gemäß § 5 TMG / § 18 Abs. 2 MStV für {LEGAL.siteName}.
        </p>

        <section className="prose-measure mt-[var(--s-6)] space-y-6 text-sm leading-relaxed text-text">
          <div>
            <h2 className="font-display text-lg font-semibold">Anbieter</h2>
            <p className="mt-2 whitespace-pre-line text-muted">
              {legalAddressLines().join("\n")}
            </p>
          </div>

          <div>
            <h2 className="font-display text-lg font-semibold">Kontakt</h2>
            <p className="mt-2 text-muted">
              E-Mail:{" "}
              <a className="text-accent underline-offset-2 hover:underline" href={`mailto:${LEGAL.email}`}>
                {LEGAL.email}
              </a>
              {LEGAL.phone ? (
                <>
                  <br />
                  Telefon: {LEGAL.phone}
                </>
              ) : null}
            </p>
          </div>

          {LEGAL.extras.length > 0 ? (
            <div>
              <h2 className="font-display text-lg font-semibold">Weitere Angaben</h2>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
                {LEGAL.extras.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <div>
            <h2 className="font-display text-lg font-semibold">Verantwortlich für den Inhalt</h2>
            <p className="mt-2 text-muted">{LEGAL.operatorName}</p>
          </div>
        </section>

        <p className="mt-[var(--s-6)] text-sm text-muted">
          <Link href="/" className="text-accent underline-offset-2 hover:underline">
            Zur Startseite
          </Link>
          {" · "}
          <Link href="/datenschutz" className="text-accent underline-offset-2 hover:underline">
            Datenschutz
          </Link>
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
