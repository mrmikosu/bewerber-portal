/**
 * Demo-/Seed-Profil für Michael Wollgramm.
 *
 * Hinweis: Snapshot-HTML und Dwell-Intervall können hinter dem Live-Renderer
 * (`src/lib/mappe.ts`) zurückbleiben — nach dem Seed ggf. einmal neu veröffentlichen.
 * Token-Hashing folgt `TOKEN_PEPPER` → `SESSION_SECRET` (wie `src/lib/crypto.ts`).
 */
import { createHash, randomBytes } from "crypto";
import { copyFile, mkdir, writeFile } from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const prisma = new PrismaClient();

const EMAIL = "bewerbung@wollgramm.de";
const PASSWORD = "Wollgramm2026!";
const APP_URL = process.env.APP_URL ?? "http://localhost:3000";
const TOKEN_PEPPER =
  process.env.TOKEN_PEPPER || process.env.SESSION_SECRET || "dev";

function hashToken(token) {
  return createHash("sha256").update(`${TOKEN_PEPPER}|${token}`).digest("hex");
}
function newToken() {
  return randomBytes(32).toString("hex");
}

const SHORT_BIO = `Interdisziplinärer Projektentwickler mit unternehmerischem, organisatorischem, pädagogischem und technologischem Hintergrund. Diplom-Betriebswirt (FH) mit langjähriger praktischer Erfahrung in unternehmerischer Verantwortung, Veranstaltungsorganisation, Marketing sowie Personal- und Einsatzplanung – ergänzt durch mehrjährige pädagogische Praxis und eigenständige Software-, Audio-/DSP- und KI-Projekte.

Business. Creativity. Technology. Unternehmerisches Denken trifft auf kreative Konzeption und technologische Entwicklung.

Schwerpunkte: Unternehmensgründung & Geschäftsführung · Eventmanagement · Marketing & Kommunikation · Personalplanung · Pädagogik · Veranstaltungstechnik · Softwareentwicklung (Rust, C++, JS) · Audio/DSP · KI-Agenten & Vibe Coding.

Nach Beendigung der Wollgramm & Wild GbR Anfang 2026 aktuell in beruflicher Neuorientierung.`;

const CAREERS = [
  {
    employer: "Wollgramm & Wild GbR",
    position: "Mitgründer und Geschäftsführer – Veranstaltungsservice",
    location: "Berlin",
    startDate: "2006-03",
    endDate: "2026-01",
    isCurrent: false,
    sortOrder: 0,
    description:
      "Unternehmensgründung und unternehmerischer Aufbau. Konzeption, Planung und Durchführung von Veranstaltungen; Gastronomie- und Eventkonzepte; Personalplanung und Mitarbeiterführung; Marketing, Kundenkommunikation und betriebswirtschaftliche Steuerung. Formate u. a. Cocktailbar zur FIFA-WM 2006 am Potsdamer Platz und Betrieb der „Woanders Bar“. Nach Beendigung Anfang 2026 in beruflicher Neuorientierung.",
  },
  {
    employer: "MILAA gGmbH",
    position: "Pädagogischer Mitarbeiter im Nachtdienst – Haus der MILAA / Clearingstelle",
    location: "Berlin",
    startDate: "2022-07",
    endDate: "2024-12",
    isCurrent: false,
    sortOrder: 1,
    description:
      "Pädagogische Tätigkeit im Nachtdienst in der Clearingstelle für unbegleitete minderjährige Ausländerinnen und Ausländer.",
  },
  {
    employer: "Eigenprojekte / Technologie",
    position: "Software-, Audio-/DSP- und KI-Projekte (autodidaktisch)",
    location: "Berlin",
    startDate: "2020-01",
    endDate: null,
    isCurrent: true,
    sortOrder: 2,
    description:
      "Synth Reconstruction Engine (Konzeption: C++/Rust/DSP/FFT/VST3). Lichtzeug Studio (Rust/Iced/DMX/WLED). Interaktives Synthesizer-Modul-Wiki (HTML/JS/PDF.js). DSP206-Editor macOS-Portierung inkl. Calibration Engine (CoreAudio/vDSP). WNDRS Kollektiv-Werkstatt (PHP, Rechte/Workflows). KI-Agenten und autonome Entwicklungsworkflows (LLMs, Automatisierung, Vibe Coding).",
  },
  {
    employer: "PENG COMMUNICATIONS",
    position: "Game & Facility Support",
    location: "Berlin",
    startDate: "2017-11",
    endDate: "2018-05",
    isCurrent: false,
    sortOrder: 3,
    description: "Game- und Facility-Support in einem kommunikations- und eventnahen Umfeld.",
  },
  {
    employer: "Woanders Bar",
    position: "Betrieb einer musikbetonten Cocktailbar mit Kleinkunstbühne",
    location: "Berlin-Neukölln",
    startDate: "2012-11",
    endDate: "2015-12",
    isCurrent: false,
    sortOrder: 4,
    description:
      "Betrieb und Organisation einer gastronomischen Veranstaltungsstätte; Verbindung von Gastronomie, Musikveranstaltungen und Kleinkunst; regelmäßiges Veranstaltungsprogramm.",
  },
  {
    employer: "Krazy Town",
    position: "Freiberuflicher Barkeeper",
    location: "Berlin",
    startDate: "2011-05",
    endDate: "2011-09",
    isCurrent: false,
    sortOrder: 5,
    description: "Freiberufliche Tätigkeit als Barkeeper.",
  },
  {
    employer: "Senat von Berlin / Löwenzahn-Grundschule",
    position: "Freiberufliche Lehr- und Projekttätigkeit",
    location: "Berlin",
    startDate: "2008-01",
    endDate: "2010-07",
    isCurrent: false,
    sortOrder: 6,
    description: "Lehr- und unterstützende Lehrtätigkeit; eigenverantwortliche Schulprojekte (Honorarbasis).",
  },
  {
    employer: "Technische Fachhochschule Wildau",
    position: "Diplom-Betriebswirt (FH) – Betriebswirtschaftslehre (Fernstudium)",
    location: "Wildau",
    startDate: "2001-09",
    endDate: "2008-05",
    isCurrent: false,
    sortOrder: 7,
    description:
      "Schwerpunkte: Marketing, Rechnungswesen/Controlling/Steuern, Personalmanagement. Abschluss: Mai 2008.",
  },
  {
    employer: "Tandem BQG",
    position: "Schulhelfer",
    location: "Berlin",
    startDate: "2002-08",
    endDate: "2009-07",
    isCurrent: false,
    sortOrder: 8,
    description:
      "Unterstützung von Lehrkräften bei der Begleitung von Schülerinnen und Schülern mit körperlichen und geistigen Behinderungen.",
  },
  {
    employer: "Emnid Institut für Markt- und Meinungsforschung",
    position: "Callcenter Agent",
    location: "Deutschland",
    startDate: "2001-06",
    endDate: "2002-08",
    isCurrent: false,
    sortOrder: 9,
    description: "Telefonische Befragungen und Marktforschungsumfragen zu aktuellen Themen.",
  },
  {
    employer: "Sala-Kochmann-Schule für Sozialpädagogik",
    position: "Fachhochschulreife",
    location: "Berlin",
    startDate: "1998-08",
    endDate: "2000-07",
    isCurrent: false,
    sortOrder: 10,
    description: "Abschluss Fachhochschulreife, Juli 2000.",
  },
];

const SECTIONS = [
  { id: "header", enabled: true },
  { id: "photo", enabled: false },
  { id: "bio", enabled: true },
  { id: "contact", enabled: true },
  { id: "career", enabled: true },
  { id: "documents", enabled: true },
  { id: "video", enabled: false },
];

async function makePdf(title, lines) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  let page = doc.addPage([595, 842]);
  let y = 800;
  const draw = (text, { size = 10, b = false, gap = 14 } = {}) => {
    const f = b ? bold : font;
    const max = 90;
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

function esc(s) {
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function renderDarkHtml(snapshot, token, appUrl) {
  const careers = snapshot.careers
    .map(
      (c) =>
        `<article class="job"><h3>${esc(c.position)} · ${esc(c.employer)}</h3><p>${esc(c.description ?? "")}</p></article>`,
    )
    .join("");
  const docs = snapshot.documents
    .map((d) => `<a href="${esc(d.href)}" target="_blank" rel="noreferrer">${esc(d.title)}</a>`)
    .join("");
  return `<!DOCTYPE html>
<html lang="de"><head>
<meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${esc(snapshot.firstName)} ${esc(snapshot.lastName)} – Bewerbungsmappe</title>
<style>
:root{--bg:#0B0B0F;--fg:#F4F4F6;--accent:#B6FF3B;--muted:#A1A1AD;--border:#2A2A35;--on-accent:#0B0B0F}
body{margin:0;font-family:Inter,system-ui,sans-serif;background:var(--bg);color:var(--fg);line-height:1.6}
main{max-width:720px;margin:0 auto;padding:3rem clamp(16px,4vw,32px) 4rem}
h1{font-family:"Space Grotesk",system-ui,sans-serif;font-size:clamp(2rem,1.6rem + 2vw,3rem);font-weight:700;line-height:1.1;margin:0 0 .35rem}
.meta{color:var(--muted);font-size:.8125rem;letter-spacing:.06em;text-transform:uppercase;font-weight:500;margin-bottom:1.5rem}
.bio{line-height:1.6;margin-bottom:2rem;font-size:1.0625rem;max-width:65ch;white-space:pre-wrap}
h2{font-family:"Space Grotesk",system-ui,sans-serif;font-size:.8125rem;letter-spacing:.06em;text-transform:uppercase;color:var(--accent);margin:2rem 0 .75rem;font-weight:600}
.job{border-left:2px solid var(--border);padding:.2rem 0 .2rem 1rem;margin:1rem 0}
.job h3{font-family:"Space Grotesk",system-ui,sans-serif;font-size:1.05rem;margin:0 0 .25rem}
.docs a{display:inline-flex;color:var(--on-accent);background:var(--accent);margin:.4rem .4rem .4rem 0;padding:10px 18px;border-radius:999px;font-size:.9375rem;font-weight:600;text-decoration:none}
</style></head><body>
<main>
<div class="header"><h1>${esc(snapshot.firstName)} ${esc(snapshot.lastName)}</h1></div>
<p class="meta">${esc(snapshot.email)}${snapshot.city ? ` · ${esc(snapshot.city)}` : ""}</p>
<p class="bio">${esc(snapshot.shortBio ?? "")}</p>
<section><h2>Berufserfahrung & Ausbildung</h2>${careers}</section>
<section class="docs"><h2>Dokumente</h2>${docs}</section>
</main>
<script>
(function(){
  const token=${JSON.stringify(token)};
  const api=${JSON.stringify(appUrl)};
  let visitor=sessionStorage.getItem('bp_v');
  if(!visitor){visitor=crypto.randomUUID().replace(/-/g,'');sessionStorage.setItem('bp_v',visitor);}
  const qr=new URLSearchParams(location.search).get('qr')||'';
  let last=Date.now(), visible=document.visibilityState==='visible';
  async function beacon(delta,ended){
    try{await fetch(api+'/api/dwell',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({publicationToken:token,visitorSession:visitor,activeMsDelta:Math.max(0,delta|0),qrToken:qr||null,ended:!!ended}),keepalive:true});}catch(_){}
  }
  setInterval(()=>{if(!visible)return;const n=Date.now();beacon(n-last,false);last=n;},15000);
  document.addEventListener('visibilitychange',()=>{const n=Date.now();if(document.visibilityState==='hidden'){visible=false;beacon(n-last,false);last=n;}else{visible=true;last=Date.now();}});
  window.addEventListener('pagehide',()=>beacon(Date.now()-last,true));
})();
</script>
</body></html>`;
}

async function main() {
  const passwordHash = await bcrypt.hash(PASSWORD, 12);
  let user = await prisma.user.findUnique({ where: { email: EMAIL } });
  if (!user) {
    user = await prisma.user.create({
      data: {
        email: EMAIL,
        passwordHash,
        displayName: "Michael Wollgramm",
        emailVerifiedAt: new Date(),
        profile: {
          create: {
            firstName: "Michael",
            lastName: "Wollgramm",
          },
        },
      },
    });
  } else {
    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        displayName: "Michael Wollgramm",
        emailVerifiedAt: new Date(),
      },
    });
  }

  let profile = await prisma.profile.findUnique({ where: { userId: user.id } });
  if (!profile) {
    profile = await prisma.profile.create({
      data: {
        userId: user.id,
        firstName: "Michael",
        lastName: "Wollgramm",
      },
    });
  }

  await prisma.profile.update({
    where: { id: profile.id },
    data: {
      firstName: "Michael",
      lastName: "Wollgramm",
      city: "Berlin",
      country: "Deutschland",
      shortBio: SHORT_BIO,
      linkedinUrl: "https://de.linkedin.com/pub/dir/Michael/Wolle/de-0-Deutschland",
      websiteUrl: "https://www.xing.com/profile/Michael_Wollgramm",
      publishTemplate: "dark",
      publishSectionsJson: JSON.stringify(SECTIONS),
      phone: null,
      street: null,
      postalCode: null,
    },
  });

  await prisma.careerEntry.deleteMany({ where: { profileId: profile.id } });
  for (const c of CAREERS) {
    await prisma.careerEntry.create({
      data: { profileId: profile.id, ...c },
    });
  }

  const docsDir = path.join(root, "uploads", profile.id, "docs");
  await mkdir(docsDir, { recursive: true });
  await prisma.portfolioDocument.deleteMany({ where: { profileId: profile.id } });

  const cvLines = [
    "Berlin · bewerbung@wollgramm.de",
    "Interdisziplinärer Projektentwickler · Unternehmertum · Eventmanagement · Pädagogik · Technologie",
    "",
    "PROFIL",
    ...SHORT_BIO.split("\n").filter(Boolean),
    "",
    "AUSGEWÄHLTE STATIONEN",
    ...CAREERS.slice(0, 6).map(
      (c) =>
        `${c.startDate}–${c.endDate ?? "heute"} · ${c.position} · ${c.employer}`,
    ),
    "",
    "KENNTNISSE",
    "Unternehmensführung · Eventmanagement · Marketing · Personalmanagement · Pädagogik",
    "KI/Automatisierung · Softwareentwicklung (Rust, C++, JS) · Audio/DSP · Veranstaltungstechnik",
    "Sprachen: Englisch (gute Kenntnisse) · Führerschein A/B",
  ];

  const anschreibenLines = [
    "Bewerbung als [Positionsbezeichnung]",
    "",
    "Sehr geehrte/r [Ansprechperson],",
    "",
    "die ausgeschriebene Position verbindet fachliche Verantwortung mit unternehmerischem und technologischem Denken. Genau diese Verbindung spricht mich an: Ich bringe einen betriebswirtschaftlichen Hochschulabschluss, mehrjährige unternehmerische Verantwortung sowie eine eigenständige technologische Entwicklungspraxis mit – Business, Kreativität und Technologie in einem Profil.",
    "",
    "Von 2006 bis Anfang 2026 habe ich die Wollgramm & Wild GbR mitgegründet und geführt, unter anderem mit strategischer Planung, Personaleinsatzplanung und Marketing. Hinzu kommen Erfahrungen im Betrieb einer musikbetonten Cocktailbar mit Kleinkunstbühne sowie pädagogische Tätigkeiten in schulischen und sozialen Kontexten.",
    "",
    "Ergänzend entwickle ich eigenständig Softwareprojekte – von Audio-/DSP-Anwendungen bis zu KI-gestützten Automatisierungs-Workflows – und arbeite praktisch mit LLM-Systemen, Agentenarchitekturen und Vibe Coding.",
    "",
    "Gern erläutere ich Ihnen im persönlichen Gespräch, wie ich meine Erfahrungen in Ihr Team einbringen kann.",
    "",
    "Mit freundlichen Grüßen",
    "Michael Wollgramm",
  ];

  const cvPdf = await makePdf("Michael Wollgramm – Lebenslauf", cvLines);
  const letterPdf = await makePdf("Michael Wollgramm – Anschreiben-Baukasten", anschreibenLines);

  const cvPath = path.join(docsDir, "cv-michael-wollgramm.pdf");
  const letterPath = path.join(docsDir, "anschreiben-baukasten.pdf");
  await writeFile(cvPath, cvPdf);
  await writeFile(letterPath, letterPdf);

  const docMeta = [
    { title: "Lebenslauf (PDF)", filePath: cvPath, sizeBytes: cvPdf.length, sortOrder: 0 },
    {
      title: "Anschreiben-Baukasten (PDF)",
      filePath: letterPath,
      sizeBytes: letterPdf.length,
      sortOrder: 1,
    },
  ];

  const createdDocs = [];
  for (const d of docMeta) {
    const row = await prisma.portfolioDocument.create({
      data: {
        profileId: profile.id,
        title: d.title,
        filePath: d.filePath,
        mimeType: "application/pdf",
        sizeBytes: d.sizeBytes,
        sortOrder: d.sortOrder,
      },
    });
    createdDocs.push(row);
  }

  // Kurzinfo
  await prisma.shortCard.deleteMany({ where: { profileId: profile.id } });
  await prisma.shortCard.create({
    data: {
      profileId: profile.id,
      title: "Michael Wollgramm – Kurzprofil",
      printSize: "a6",
      status: "draft",
      contentJson: JSON.stringify({
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "Business. Creativity. Technology. – Interdisziplinärer Projektentwickler aus Berlin.",
              },
            ],
          },
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "Diplom-Betriebswirt (FH) · 20 Jahre Veranstaltungsservice als Mitgründer · Pädagogik · Software/DSP/KI.",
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
      }),
    },
  });

  // Publish
  const careers = await prisma.careerEntry.findMany({
    where: { profileId: profile.id },
    orderBy: [{ sortOrder: "asc" }, { startDate: "desc" }],
  });
  const raw = newToken();
  const pubDir = path.join(root, "uploads", "mappen", raw, "docs");
  await mkdir(pubDir, { recursive: true });
  const publishedDocs = [];
  for (const doc of createdDocs) {
    const fileName = `${doc.id}.pdf`;
    await copyFile(doc.filePath, path.join(pubDir, fileName));
    publishedDocs.push({
      id: doc.id,
      title: doc.title,
      fileName,
      href: `/m/${raw}/doc/${doc.id}`,
    });
  }

  const snapshot = {
    firstName: "Michael",
    lastName: "Wollgramm",
    email: EMAIL,
    phone: null,
    city: "Berlin",
    shortBio: SHORT_BIO,
    careers: careers.map((c) => ({
      employer: c.employer,
      position: c.position,
      description: c.description,
    })),
    hasPhoto: false,
    hasVideo: false,
    template: "dark",
    sections: SECTIONS,
    documents: publishedDocs.map((d) => ({
      id: d.id,
      title: d.title,
      href: d.href,
    })),
  };

  const html = renderDarkHtml(snapshot, raw, APP_URL);
  const htmlPath = path.join(root, "uploads", "mappen", `${raw}.html`);
  await writeFile(htmlPath, html, "utf8");

  await prisma.portfolioPublication.updateMany({
    where: { profileId: profile.id, status: "published" },
    data: { status: "revoked", revokedAt: new Date() },
  });

  const pub = await prisma.portfolioPublication.create({
    data: {
      profileId: profile.id,
      tokenHash: hashToken(raw),
      status: "published",
      snapshotJson: JSON.stringify({
        ...snapshot,
        htmlPath,
        documents: publishedDocs,
        hasPhoto: false,
        photoPath: null,
      }),
    },
  });

  console.log(
    JSON.stringify(
      {
        ok: true,
        email: EMAIL,
        password: PASSWORD,
        profile_id: profile.id,
        careers: careers.length,
        documents: createdDocs.length,
        publication_id: pub.id,
        public_url: `${APP_URL}/m/${raw}`,
        login_url: `${APP_URL}/login`,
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
