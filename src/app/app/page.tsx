import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { requireProfile } from "@/lib/profile";
import { prisma } from "@/lib/db";
import { Card, PageHeader, StatusBanner } from "@/components/ui";
import { DashboardLiveLink } from "@/components/DashboardLiveLink";
import { resolvePublicOrigin } from "@/lib/app-config";
import { resolvePubToken } from "@/lib/pub-token";
import { isPublishStale } from "@/lib/stale-publish";

export default async function AppDashboardPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const profile = await requireProfile(session.userId);
  const [
    careerCount,
    docCount,
    activePub,
    allPubs,
    shortCardCount,
    qrCount,
    assignedQrCount,
  ] = await Promise.all([
    prisma.careerEntry.count({ where: { profileId: profile.id } }),
    prisma.portfolioDocument.count({ where: { profileId: profile.id } }),
    prisma.portfolioPublication.findFirst({
      where: { profileId: profile.id, status: "published", revokedAt: null },
      orderBy: { publishedAt: "desc" },
    }),
    prisma.portfolioPublication.findMany({
      where: { profileId: profile.id },
      select: { id: true },
    }),
    prisma.shortCard.count({
      where: { profileId: profile.id, status: "ready" },
    }),
    prisma.qrCode.count({
      where: {
        OR: [
          { shortCard: { profileId: profile.id } },
          { publication: { profileId: profile.id } },
        ],
      },
    }),
    prisma.qrCode.count({
      where: {
        recipientName: { not: null },
        OR: [
          { shortCard: { profileId: profile.id } },
          { publication: { profileId: profile.id } },
        ],
      },
    }),
  ]);

  const pubIds = allPubs.map((p) => p.id);
  const [scanCount, sessionCount, docClickCount] = pubIds.length
    ? await Promise.all([
        prisma.scanEvent.count({
          where: { qrCode: { publicationId: { in: pubIds } } },
        }),
        prisma.pageSession.count({
          where: { publicationId: { in: pubIds } },
        }),
        prisma.documentEvent.count({
          where: { publicationId: { in: pubIds } },
        }),
      ])
    : [0, 0, 0];

  const origin = await resolvePublicOrigin();
  const token = activePub ? resolvePubToken(activePub) : null;
  const publicUrl = token ? `${origin}/m/${token}` : null;
  const stale =
    activePub != null &&
    isPublishStale(profile.updatedAt, activePub.publishedAt);

  const steps = [
    {
      done: Boolean(profile.shortBio?.trim()) && careerCount > 0,
      label: "Profil & Werdegang pflegen",
      detail: `${careerCount} Stationen${profile.photoPath ? " · Foto vorhanden" : ""}`,
      href: "/app/profil",
      cta: "Profil öffnen",
    },
    {
      done: docCount > 0 || Boolean(profile.videoPath),
      label: "Unterlagen (PDF) oder Video ergänzen",
      detail: `${docCount} PDFs${profile.videoPath ? " · Video aktiv" : ""}`,
      href: docCount > 0 ? "/app/profil#video" : "/app/mappe/veroeffentlichen",
      cta: docCount > 0 ? "Video prüfen" : "PDFs hochladen",
    },
    {
      done: Boolean(activePub),
      label: "Bewerbungsmappe veröffentlichen",
      detail: activePub
        ? `Zuletzt aktualisiert am ${new Date(activePub.publishedAt).toLocaleDateString("de-DE")}`
        : "Noch nicht veröffentlicht",
      href: "/app/mappe/veroeffentlichen",
      cta: activePub ? "Einstellungen" : "Jetzt veröffentlichen",
    },
    {
      done: shortCardCount > 0,
      label: "Druckkarten-Serie mit QR drucken",
      detail: `${shortCardCount} fertige Serien · ${qrCount} QR-Codes`,
      href: "/app/kurzinfos",
      cta: "Druckkarten",
    },
  ];
  const completedSteps = steps.filter((s) => s.done).length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Übersicht"
        title={`Hallo, ${profile.firstName}`}
        tip="Startpunkt: Live-Link, Kennzahlen und Checkliste bis zur gedruckten Karte."
        description="Ihr zentraler Einstieg für Bewerbungsmappe, druckfertige Druckkarten und Auswertungen."
      />

      {stale ? (
        <StatusBanner
          tone="info"
          message="Ihr Profil wurde seit der letzten Veröffentlichung geändert. Bitte Mappe erneut veröffentlichen, damit der Live-Link den aktuellen Stand zeigt."
        />
      ) : null}

      <Card
        title="Öffentliche Bewerbungsmappe"
        tip="Geheimer Token-Link ohne Extra-Passwort. QR-Codes auf Druckkarten führen hierher."
        description={
          publicUrl
            ? "Diesen Link teilen Sie direkt oder über Ihre gedruckten Druckkarten-QR-Codes."
            : "Sobald Sie Ihre Mappe veröffentlichen, erscheint hier dauerhaft Ihr geheimer Live-Link."
        }
      >
        {publicUrl ? (
          <div className="space-y-4">
            <div className="rounded-[var(--r-md)] border border-border bg-surface-2 p-4">
              <DashboardLiveLink url={publicUrl} />
            </div>
            <div className="flex flex-wrap gap-3 text-sm">
              <Link
                href="/app/mappe/veroeffentlichen"
                className="text-muted underline-offset-2 hover:text-text hover:underline"
              >
                Vorlage, Blöcke &amp; PDFs bearbeiten →
              </Link>
              <Link
                href="/app/kurzinfos"
                className="text-muted underline-offset-2 hover:text-text hover:underline"
              >
                Neue Druckkarten-Serie drucken →
              </Link>
            </div>
          </div>
        ) : (
          <Link
            href="/app/mappe/veroeffentlichen"
            className="inline-flex h-11 items-center rounded-full bg-accent px-5 text-sm font-semibold text-on-accent transition hover:brightness-110"
          >
            Mappe einrichten &amp; veröffentlichen
          </Link>
        )}
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card tip="Anzahl erfasster Scans über Druckkarten-QR (/q/…).">
          <p className="label-meta">QR-Scans</p>
          <p className="mt-2 font-display text-3xl tabular-nums">{scanCount}</p>
        </Card>
        <Card tip="Sitzungen auf der öffentlichen Mappe (mit gemessener Verweildauer).">
          <p className="label-meta">Mappe-Besuche</p>
          <p className="mt-2 font-display text-3xl tabular-nums">{sessionCount}</p>
        </Card>
        <Card tip="Klicks auf PDF-Unterlagen in der veröffentlichten Mappe.">
          <p className="label-meta">PDF-Aufrufe</p>
          <p className="mt-2 font-display text-3xl tabular-nums">{docClickCount}</p>
        </Card>
        <Card tip="Ausgegebene QR-Exemplare mit Empfänger / Gesamtzahl aktiver Codes.">
          <p className="label-meta">Karten verteilt</p>
          <p className="mt-2 font-display text-3xl tabular-nums">
            {assignedQrCount}
            <span className="text-base text-muted"> / {qrCount}</span>
          </p>
        </Card>
      </div>

      <Card
        title={`Nächste Schritte (${completedSteps}/${steps.length})`}
        tip="Checkliste: Profil → Mappe veröffentlichen → Druckkarten → Analytics."
        description="Vom vollständigen Profil bis zur gedruckten Druckkarte."
      >
        <ul className="divide-y divide-border">
          {steps.map((step) => (
            <li
              key={step.label}
              className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
            >
              <div className="flex items-start gap-3">
                <span
                  aria-hidden="true"
                  className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                    step.done
                      ? "border-success/50 bg-success/15 text-success"
                      : "border-border bg-surface-2 text-muted"
                  }`}
                >
                  {step.done ? "✓" : "•"}
                </span>
                <div>
                  <p className="font-medium text-text">{step.label}</p>
                  <p className="text-xs text-muted">{step.detail}</p>
                </div>
              </div>
              <Link
                href={step.href}
                className="inline-flex h-10 items-center rounded-full border border-border px-4 text-sm text-text transition hover:border-accent"
              >
                {step.cta}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
