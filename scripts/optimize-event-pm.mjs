/**
 * OBSOLETE — one-off content reposition (Event-/Projektmanagement).
 * Hardcoded PROFILE_ID; do not run against current DBs without updating IDs.
 * Prefer editing profile content in the app or re-running `seed-michael.mjs`.
 *
 * Originally: repositions Michael Wollgramm's profile toward
 * Eventmanagement + Projektmanagement without rotating the public Mappe token.
 */
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { PrismaClient } from "@prisma/client";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const prisma = new PrismaClient();

const EMAIL = "bewerbung@wollgramm.de";
const PROFILE_ID = "cmxez63nf0001fpekiknxx3wf";

const HEADLINE = "Event- & Projektmanager | Veranstaltungsorganisation & Steuerung";

const CLAIM =
  "Von der Idee bis zur Durchführung – Events und Projekte, die greifen.";

const SHORT_BIO = `Event- und Projektmanager mit Diplom-Betriebswirt (FH) und rund 20 Jahren Praxis in Veranstaltungsorganisation, Gastronomiekonzepten und unternehmerischer Projektsteuerung.

Als Mitgründer und Geschäftsführer der Wollgramm & Wild GbR habe ich Formate von der Konzeption über Budget, Personal und Marketing bis zur Live-Durchführung verantwortet – darunter Großevents (u. a. Cocktailbar zur FIFA-WM 2006 am Potsdamer Platz) und der Betrieb der „Woanders Bar“ mit laufendem Programm.

Stärken: End-to-End-Projektsteuerung, Stakeholder- und Kundenkommunikation, Personal- und Einsatzplanung, Ablauf- und Qualitätskontrolle sowie die Verbindung von Organisation, Kreativität und Technik. Ergänzend: Erfahrung in pädagogischer Teamarbeit und digitalen Werkzeugen für Planung und Umsetzung.

Nach Beendigung der GbR Anfang 2026 gezielt auf Positionen im Event- und Projektmanagement ausgerichtet.`;

const MINI_BIO =
  "Event- und Projektmanager mit 20 Jahren Praxis: Konzeption, Personal, Budget und Durchführung – von Großformaten bis zum laufenden Veranstaltungsbetrieb.";

const SKILLS = [
  "Eventmanagement",
  "Projektsteuerung",
  "Veranstaltungsorganisation",
  "Budget- & Ressourcenplanung",
  "Personal- & Einsatzplanung",
  "Stakeholder-Kommunikation",
  "Marketing & Kommunikation",
  "Gastronomie- & Eventkonzepte",
  "Ablauf- & Qualitätskontrolle",
  "Teamführung",
  "Veranstaltungstechnik",
  "Englisch (gute Kenntnisse)",
];

const SECTIONS = [
  { id: "header", enabled: true },
  { id: "photo", enabled: true },
  { id: "bio", enabled: true },
  { id: "skills", enabled: true },
  { id: "contact", enabled: true },
  { id: "career", enabled: true },
  { id: "references", enabled: true },
  { id: "documents", enabled: true },
  { id: "video", enabled: true },
];

/** Career updates keyed by sortOrder (existing rows). */
const CAREER_UPDATES = {
  0: {
    kind: "job",
    employer: "Wollgramm & Wild GbR",
    position: "Mitgründer & Geschäftsführer – Event- und Projektleitung",
    location: "Berlin",
    featured: true,
    description:
      "Unternehmensgründung und operative Leitung eines Veranstaltungsservice. Verantwortung für Konzeption, Planung, Budget und Durchführung von Events; Aufbau von Gastronomie- und Eventkonzepten; Personal- und Einsatzplanung, Mitarbeiterführung, Marketing sowie Kunden- und Stakeholderkommunikation. Formate u. a. Cocktailbar zur FIFA-WM 2006 am Potsdamer Platz und Betrieb der „Woanders Bar“. Nach Beendigung Anfang 2026 Fokus auf Event- und Projektmanagement.",
  },
  1: {
    kind: "job",
    employer: "MILAA gGmbH",
    position: "Pädagogischer Mitarbeiter im Nachtdienst – Haus der MILAA / Clearingstelle",
    location: "Berlin",
    featured: false,
    description:
      "Verantwortung im Schichtbetrieb einer Clearingstelle: strukturierte Abläufe, Teamabstimmung und zuverlässige Betreuung in einem sensiblen Umfeld – stärkt Organisationsvermögen, Belastungstauglichkeit und klare Kommunikation.",
  },
  2: {
    kind: "project",
    employer: "Eigenprojekte / Digitale Werkzeuge",
    position: "Digitale Projektwerkzeuge für Planung, Licht & Audio",
    location: "Berlin",
    featured: false,
    isCurrent: true,
    description:
      "Eigenständige Projektarbeit von Anforderung bis Umsetzung: digitale Tools für Lichtsteuerung (DMX/WLED), Audio-/DSP-Workflows und kollaborative Werkstattprozesse. Zeigt strukturiertes Projektvorgehen, technische Affinität und die Fähigkeit, Tools für Event- und Produktionskontexte nutzbar zu machen.",
  },
  3: {
    kind: "job",
    employer: "PENG COMMUNICATIONS",
    position: "Game & Facility Support – Event- und Locationsbetrieb",
    location: "Berlin",
    featured: true,
    description:
      "Unterstützung im laufenden Betrieb einer kommunikations- und eventnahen Location: Facility- und Gästeprozesse, reibungslose Abläufe vor Ort und schnelle Problemlösung im Live-Betrieb.",
  },
  4: {
    kind: "job",
    employer: "Woanders Bar",
    position: "Betriebsleitung – Cocktailbar mit Kleinkunst- und Musikprogramm",
    location: "Berlin-Neukölln",
    featured: true,
    description:
      "Operative Leitung einer Veranstaltungsstätte: Programmplanung und Durchführung von Musik- und Kleinkunstformaten, Gastronomieprozesse, Personal- und Schichtplanung, Gästekommunikation und Qualitätssicherung im laufenden Betrieb.",
  },
  5: {
    kind: "job",
    employer: "Krazy Town",
    position: "Freiberuflicher Barkeeper",
    location: "Berlin",
    featured: false,
    description:
      "Service und Bar-Betrieb in hochfrequentierten Situationen – Gästeorientierung, Tempo und Teamabstimmung unter Live-Bedingungen.",
  },
  6: {
    kind: "job",
    employer: "Senat von Berlin / Löwenzahn-Grundschule",
    position: "Freiberufliche Lehr- und Projekttätigkeit",
    location: "Berlin",
    featured: false,
    description:
      "Eigenverantwortliche Schulprojekte und Lehrtätigkeit auf Honorarbasis: Zielklärung, Vorbereitung, Durchführung und Nachbereitung mit klaren Zeit- und Abstimmungsrahmen.",
  },
  7: {
    kind: "education",
    employer: "Technische Fachhochschule Wildau",
    position: "Diplom-Betriebswirt (FH) – Betriebswirtschaftslehre (Fernstudium)",
    location: "Wildau",
    featured: false,
    isHighestDegree: true,
    description:
      "Schwerpunkte Marketing, Rechnungswesen/Controlling/Steuern und Personalmanagement – belastbare Basis für Budgetverantwortung, Kalkulation und Personaleinsatz im Event- und Projektumfeld. Abschluss: Mai 2008.",
  },
  8: {
    kind: "job",
    employer: "Tandem BQG",
    position: "Schulhelfer",
    location: "Berlin",
    featured: false,
    description:
      "Unterstützung von Lehrkräften bei der Begleitung von Schülerinnen und Schülern mit Behinderungen – verlässliche Teamarbeit, Empathie und strukturierte Tagesabläufe.",
  },
  9: {
    kind: "job",
    employer: "Emnid Institut für Markt- und Meinungsforschung",
    position: "Callcenter Agent",
    location: "Deutschland",
    featured: false,
    description:
      "Telefonische Befragungen und Marktforschung: strukturierte Gesprächsführung, Zielerreichung und Auswertung unter Zeitvorgaben.",
  },
  10: {
    kind: "education",
    employer: "Sala-Kochmann-Schule für Sozialpädagogik",
    position: "Fachhochschulreife",
    location: "Berlin",
    featured: false,
    description: "Abschluss Fachhochschulreife, Juli 2000.",
  },
};

async function makePdf(title, lines) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  let page = doc.addPage([595, 842]);
  let y = 800;
  const draw = (text, { size = 10, b = false, gap = 14 } = {}) => {
    const f = b ? bold : font;
    const max = 92;
    const words = String(text).split(/\s+/);
    let line = "";
    for (const w of words) {
      const trial = line ? `${line} ${w}` : w;
      if (trial.length > max) {
        if (y < 50) {
          page = doc.addPage([595, 842]);
          y = 800;
        }
        page.drawText(line, { x: 50, y, size, font: f, color: rgb(0.1, 0.1, 0.12) });
        y -= gap;
        line = w;
      } else line = trial;
    }
    if (line) {
      if (y < 50) {
        page = doc.addPage([595, 842]);
        y = 800;
      }
      page.drawText(line, { x: 50, y, size, font: f, color: rgb(0.1, 0.1, 0.12) });
      y -= gap;
    }
  };
  draw(title, { size: 16, b: true, gap: 22 });
  y -= 6;
  for (const line of lines) draw(line, { size: 10, gap: 13 });
  return Buffer.from(await doc.save());
}

async function main() {
  const profile = await prisma.profile.findUnique({ where: { id: PROFILE_ID } });
  if (!profile) throw new Error(`Profile ${PROFILE_ID} not found`);

  await prisma.profile.update({
    where: { id: profile.id },
    data: {
      headline: HEADLINE,
      claimQuote: CLAIM,
      shortBio: SHORT_BIO,
      miniBio: MINI_BIO,
      skillsJson: JSON.stringify(SKILLS),
      publishSectionsJson: JSON.stringify(SECTIONS),
      // keep existing template/photo/video/city/links
    },
  });

  const careers = await prisma.careerEntry.findMany({
    where: { profileId: profile.id },
    orderBy: [{ sortOrder: "asc" }],
  });

  for (const row of careers) {
    const patch = CAREER_UPDATES[row.sortOrder];
    if (!patch) continue;
    await prisma.careerEntry.update({
      where: { id: row.id },
      data: {
        kind: patch.kind ?? row.kind,
        employer: patch.employer ?? row.employer,
        position: patch.position ?? row.position,
        location: patch.location ?? row.location,
        description: patch.description ?? row.description,
        featured: patch.featured ?? false,
        isHighestDegree: patch.isHighestDegree ?? row.isHighestDegree,
        isCurrent: patch.isCurrent ?? row.isCurrent,
      },
    });
  }

  const updatedCareers = await prisma.careerEntry.findMany({
    where: { profileId: profile.id },
    orderBy: [{ sortOrder: "asc" }],
  });

  const docsDir = path.join(root, "uploads", profile.id, "docs");
  await mkdir(docsDir, { recursive: true });

  const cvLines = [
    "Berlin · bewerbung@wollgramm.de",
    HEADLINE,
    CLAIM,
    "",
    "PROFIL",
    ...SHORT_BIO.split("\n").filter(Boolean),
    "",
    "SCHWERPUNKTE (AUSZUG)",
    ...updatedCareers
      .filter((c) => c.featured)
      .map(
        (c) =>
          `${c.startDate}–${c.endDate ?? "heute"} · ${c.position} · ${c.employer}`,
      ),
    "",
    "WEITERE STATIONEN",
    ...updatedCareers
      .filter((c) => !c.featured)
      .slice(0, 6)
      .map(
        (c) =>
          `${c.startDate}–${c.endDate ?? "heute"} · ${c.position} · ${c.employer}`,
      ),
    "",
    "KENNTNISSE",
    SKILLS.slice(0, 8).join(" · "),
    SKILLS.slice(8).join(" · "),
    "Führerschein A/B",
  ];

  const anschreibenLines = [
    "Bewerbung als Eventmanager / Projektmanager",
    "",
    "Sehr geehrte/r [Ansprechperson],",
    "",
    "mit dieser Bewerbung bringe ich rund 20 Jahre Praxis in Veranstaltungsorganisation und unternehmerischer Projektsteuerung mit – von der Konzeption über Budget und Personal bis zur zuverlässigen Durchführung vor Ort.",
    "",
    "Als Mitgründer und Geschäftsführer der Wollgramm & Wild GbR (2006–Anfang 2026) habe ich Eventformate geplant und umgesetzt, Teams gesteuert und Kundenerwartungen mit operativer Realität verbunden. Dazu gehören Großformate wie die Cocktailbar zur FIFA-WM 2006 am Potsdamer Platz sowie der laufende Betrieb der „Woanders Bar“ mit Musik- und Kleinkunstprogramm.",
    "",
    "Mein Diplom-Betriebswirt (FH) mit Schwerpunkten Marketing, Controlling und Personalmanagement bildet die kaufmännische Basis; ergänzend arbeite ich souverän mit digitalen Werkzeugen und halte Abläufe auch unter Live-Bedingungen stabil.",
    "",
    "Ich bewerbe mich gezielt auf Positionen im Event- und Projektmanagement und freue mich darauf, zu zeigen, wie ich Ihr Team von der Vorbereitung bis zur Durchführung entlasten kann.",
    "",
    "Mit freundlichen Grüßen",
    "Michael Wollgramm",
  ];

  const cvPdf = await makePdf("Michael Wollgramm – Lebenslauf", cvLines);
  const letterPdf = await makePdf(
    "Michael Wollgramm – Anschreiben (Event- & Projektmanagement)",
    anschreibenLines,
  );

  const cvPath = path.join(docsDir, "cv-michael-wollgramm.pdf");
  const letterPath = path.join(docsDir, "anschreiben-event-pm.pdf");
  await writeFile(cvPath, cvPdf);
  await writeFile(letterPath, letterPdf);

  await prisma.portfolioDocument.deleteMany({ where: { profileId: profile.id } });
  await prisma.portfolioDocument.createMany({
    data: [
      {
        profileId: profile.id,
        title: "Lebenslauf (PDF)",
        filePath: cvPath,
        mimeType: "application/pdf",
        sizeBytes: cvPdf.length,
        sortOrder: 0,
      },
      {
        profileId: profile.id,
        title: "Anschreiben Event- & Projektmanagement (PDF)",
        filePath: letterPath,
        mimeType: "application/pdf",
        sizeBytes: letterPdf.length,
        sortOrder: 1,
      },
    ],
  });

  const shortCards = await prisma.shortCard.findMany({
    where: { profileId: profile.id },
  });
  const shortContent = JSON.stringify({
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "Event- & Projektmanager aus Berlin – von der Idee bis zur Durchführung.",
          },
        ],
      },
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "Diplom-Betriebswirt (FH) · 20 Jahre Veranstaltungsservice · Personal, Budget, Abläufe.",
          },
        ],
      },
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "bewerbung@wollgramm.de · Mappe online per QR",
          },
        ],
      },
    ],
  });

  if (shortCards.length) {
    for (const sc of shortCards) {
      await prisma.shortCard.update({
        where: { id: sc.id },
        data: {
          title: "Michael Wollgramm – Event & Projektmanagement",
          contentJson: shortContent,
        },
      });
    }
  } else {
    await prisma.shortCard.create({
      data: {
        profileId: profile.id,
        title: "Michael Wollgramm – Event & Projektmanagement",
        printSize: "a6",
        status: "draft",
        contentJson: shortContent,
      },
    });
  }

  console.log(
    JSON.stringify(
      {
        ok: true,
        email: EMAIL,
        headline: HEADLINE,
        skills: SKILLS.length,
        careers_updated: Object.keys(CAREER_UPDATES).length,
        featured: updatedCareers.filter((c) => c.featured).map((c) => c.employer),
        miniBio_chars: MINI_BIO.length,
        next: "POST /api/mappe without rotate to refresh public snapshot",
      },
      null,
      2,
    ),
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
