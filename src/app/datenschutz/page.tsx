import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";
import { LEGAL } from "@/lib/legal";

export default function DatenschutzPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <main id="inhalt" className="container flex-1 py-[var(--s-7)]">
        <p className="label-meta mb-[var(--s-3)] text-accent">Rechtliches</p>
        <h1 className="font-display text-[length:var(--fs-h2)]">Datenschutzerklärung</h1>
        <p className="prose-measure mt-2 text-sm text-muted">
          Informationen zur Verarbeitung personenbezogener Daten beim Betrieb von {LEGAL.siteName}.
        </p>

        <div className="prose-measure mt-[var(--s-6)] space-y-6 text-sm leading-relaxed text-text">
          <section>
            <h2 className="font-display text-lg font-semibold">1. Verantwortlicher</h2>
            <p className="mt-2 text-muted">
              {LEGAL.operatorName}
              <br />
              {LEGAL.street}, {LEGAL.postalCode} {LEGAL.city}
              <br />
              E-Mail:{" "}
              <a className="text-accent underline-offset-2 hover:underline" href={`mailto:${LEGAL.email}`}>
                {LEGAL.email}
              </a>
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold">2. Hosting und Server-Logs</h2>
            <p className="mt-2 text-muted">
              Beim Aufruf der Website werden technisch notwendige Verbindungsdaten (z. B. IP-Adresse,
              Zeitpunkt, angeforderte Ressource, User-Agent) in Server-Logs verarbeitet. Rechtsgrundlage
              ist Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse an Betrieb und Sicherheit).
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold">3. Konto und Bewerbungsmappe</h2>
            <p className="mt-2 text-muted">
              Für die Nutzung des Portals werden Konto- und Profildaten (Name, E-Mail, Passwort-Hash,
              Bewerbungsinhalte, Medien) gespeichert, soweit Sie diese anlegen. Rechtsgrundlage ist
              Art. 6 Abs. 1 lit. b DSGVO (Vertrag / vorvertragliche Maßnahmen) bzw. Ihre Einwilligung
              bei freiwilligen Angaben.
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold">4. Öffentliche Mappe und QR-Scans</h2>
            <p className="mt-2 text-muted">
              Die Bewerbungsmappe ist über einen geheimen Link erreichbar (kein zusätzliches Passwort).
              Beim Öffnen einer Mappe bzw. eines Druckkarten-QR-Codes können Scan-Ereignisse und die
              ungefähre Verweildauer sowie Geräteklasse erfasst werden, damit Bewerber die Reichweite
              ihrer Karten auswerten können. Es werden keine Werbe-Cookies gesetzt. Rechtsgrundlage ist
              Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse der Bewerber an Messbarkeit) bzw.
              Art. 6 Abs. 1 lit. b DSGVO im Verhältnis zum Portal-Nutzer.
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold">5. Sitzungs-Cookie</h2>
            <p className="mt-2 text-muted">
              Für die Anmeldung wird ein technisch notwendiges Session-Cookie gesetzt. Ohne dieses
              Cookie ist die geschützte App-Oberfläche nicht nutzbar.
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold">6. Speicherdauer</h2>
            <p className="mt-2 text-muted">
              Kontodaten bleiben gespeichert, solange das Konto besteht. Analytics-Ereignisse werden
              zweckgebunden zur Auswertung vorgehalten und können vom Kontoinhaber bzw. bei
              Kontolöschung entfernt werden.
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold">7. Ihre Rechte</h2>
            <p className="mt-2 text-muted">
              Sie haben das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung,
              Datenübertragbarkeit sowie Widerspruch gegen Verarbeitungen auf Basis berechtigter
              Interessen. Außerdem besteht ein Beschwerderecht bei einer Aufsichtsbehörde.
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-semibold">8. Stand</h2>
            <p className="mt-2 text-muted">Diese Erklärung gilt für den Soft-Launch und kann aktualisiert werden.</p>
          </section>
        </div>

        <p className="mt-[var(--s-6)] text-sm text-muted">
          <Link href="/" className="text-accent underline-offset-2 hover:underline">
            Zur Startseite
          </Link>
          {" · "}
          <Link href="/impressum" className="text-accent underline-offset-2 hover:underline">
            Impressum
          </Link>
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
