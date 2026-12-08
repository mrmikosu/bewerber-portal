export type PrintSizeId = "business_card" | "a6" | "a5";

export type KurzinfoCareerFact = {
  kind?: "job" | "education" | "project" | string | null;
  employer: string;
  position: string;
  location?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  isCurrent?: boolean;
  featured?: boolean;
  isHighestDegree?: boolean;
};

export type ProfileKurzinfoSource = {
  firstName: string;
  lastName: string;
  headline?: string | null;
  claimQuote?: string | null;
  city?: string | null;
  shortBio?: string | null;
  miniBio?: string | null;
  email: string;
  phone?: string | null;
  skills?: string[] | null;
  careers?: KurzinfoCareerFact[] | null;
  printSize?: PrintSizeId | string | null;
};

export type KurzinfoSteckbrief = {
  title: string;
  /** Highest degree line under the name */
  degree: string;
  subtitle: string;
  quote: string;
  bio: string;
  facts: string[];
  contact: string;
  skills: string[];
  /** Flat text for list preview / legacy body slot */
  body: string;
};

function normalizePrintSize(raw: unknown): PrintSizeId {
  if (raw === "business_card" || raw === "a5") return raw;
  return "a6";
}

function truncateAtWord(text: string, max: number): string {
  const t = text.trim().replace(/\s+/g, " ");
  if (!max || t.length <= max) return t;
  const cut = t.slice(0, Math.max(0, max - 1));
  const lastSpace = cut.lastIndexOf(" ");
  const base = lastSpace > 40 ? cut.slice(0, lastSpace) : cut;
  return `${base.trimEnd()}…`;
}

function yearRange(
  start?: string | null,
  end?: string | null,
  isCurrent?: boolean,
): string {
  const sy = (start ?? "").slice(0, 4);
  if (isCurrent) return sy ? `${sy}–heute` : "heute";
  const ey = (end ?? "").slice(0, 4);
  if (sy && ey) return sy === ey ? sy : `${sy}–${ey}`;
  return sy || ey || "";
}

function byStartDesc(a: KurzinfoCareerFact, b: KurzinfoCareerFact): number {
  return String(b.startDate ?? "").localeCompare(String(a.startDate ?? ""));
}

function factKey(c: KurzinfoCareerFact): string {
  return `${c.kind ?? ""}|${c.employer}|${c.position}`;
}

function formatStation(
  label: string,
  c: KurzinfoCareerFact,
): string {
  const years = yearRange(c.startDate, c.endDate, c.isCurrent);
  const loc = c.location?.trim();
  const tail = [years, loc].filter(Boolean).join(" · ");
  return `${label} · ${c.position} · ${c.employer}${tail ? ` (${tail})` : ""}`;
}

function pickFacts(
  careers: KurzinfoCareerFact[],
  maxFacts: number,
  opts: { skipDegreeFact?: boolean } = {},
): string[] {
  const used = new Set<string>();
  const facts: string[] = [];

  const add = (line: string, c?: KurzinfoCareerFact) => {
    if (facts.length >= maxFacts) return;
    if (c) {
      const k = factKey(c);
      if (used.has(k)) return;
      used.add(k);
    }
    const clean = line.trim();
    if (!clean) return;
    facts.push(clean);
  };

  const jobs = careers.filter((c) => (c.kind ?? "job") === "job");
  const education = careers.filter((c) => c.kind === "education");

  const current =
    careers.find((c) => c.isCurrent) ??
    jobs.find((j) => j.isCurrent) ??
    [...jobs].sort(byStartDesc)[0];
  if (current) {
    const label = current.isCurrent
      ? "Aktuell"
      : (current.kind ?? "job") === "job"
        ? "Zuletzt"
        : current.kind === "project"
          ? "Projekt"
          : "Station";
    add(formatStation(label, current), current);
  }

  const degree =
    education.find((e) => e.isHighestDegree) ??
    [...education].sort(byStartDesc)[0];
  if (degree && !opts.skipDegreeFact) {
    add(formatStation("Abschluss", degree), degree);
  }

  const featured = careers.filter((c) => c.featured).sort(byStartDesc);
  for (const f of featured) {
    if (facts.length >= maxFacts) break;
    const label =
      f.kind === "education"
        ? "Bildung"
        : f.kind === "project"
          ? "Projekt"
          : "Schwerpunkt";
    add(formatStation(label, f), f);
  }

  return facts;
}

function formatDegreeLine(c: KurzinfoCareerFact): string {
  const pos = (c.position ?? "").trim();
  const emp = (c.employer ?? "").trim();
  if (pos && emp && emp.length <= 40) return `${pos} · ${emp}`;
  return pos || emp;
}

/**
 * Builds format-aware Kurzinfo steckbrief from profile + career.
 * Name → degree → headline; miniBio for cards (fallback shortBio).
 */
export function profileKurzinfoContent(
  profile: ProfileKurzinfoSource,
): KurzinfoSteckbrief {
  const printSize = normalizePrintSize(profile.printSize);
  const title = `${profile.firstName} ${profile.lastName}`.trim() || "Druckkarte";
  const careers = Array.isArray(profile.careers) ? profile.careers : [];
  const skillsAll = Array.isArray(profile.skills)
    ? profile.skills.map((s) => String(s).trim()).filter(Boolean)
    : [];

  const maxFacts = printSize === "business_card" ? 3 : printSize === "a5" ? 5 : 4;
  const bioMax = printSize === "business_card" ? 90 : printSize === "a5" ? 260 : 180;
  const quoteMax = printSize === "business_card" ? 72 : 140;
  const skillMax = printSize === "business_card" ? 0 : 4;

  const education = careers.filter((c) => c.kind === "education");
  const degreeEntry =
    education.find((e) => e.isHighestDegree) ??
    [...education].sort(byStartDesc)[0];
  const degree = degreeEntry ? formatDegreeLine(degreeEntry) : "";

  const facts = pickFacts(careers, maxFacts, { skipDegreeFact: Boolean(degree) });
  const latestJob =
    careers.find((c) => (c.kind ?? "job") === "job" && c.isCurrent) ??
    careers.filter((c) => (c.kind ?? "job") === "job").sort(byStartDesc)[0];

  const subtitle =
    (profile.headline ?? "").trim() ||
    (latestJob ? `${latestJob.position} · ${latestJob.employer}` : "");

  const quote = truncateAtWord((profile.claimQuote ?? "").trim(), quoteMax);
  const mini = (profile.miniBio ?? "").trim();
  const short = (profile.shortBio ?? "").trim();
  const bio = truncateAtWord(mini || short, bioMax);
  const skills = skillsAll.slice(0, skillMax);
  const contact = [profile.city, profile.email, profile.phone]
    .map((x) => (x ?? "").trim())
    .filter(Boolean)
    .join(" · ");

  const bodyParts: string[] = [];
  if (degree) bodyParts.push(degree);
  if (quote) bodyParts.push(`„${quote}“`);
  if (bio) bodyParts.push(bio);
  if (facts.length) bodyParts.push(facts.map((f) => `• ${f}`).join("\n"));
  if (skills.length) bodyParts.push(skills.join(" · "));
  if (contact) bodyParts.push(contact);

  return {
    title,
    degree,
    subtitle,
    quote,
    bio,
    facts,
    contact,
    skills,
    body: bodyParts.join("\n\n"),
  };
}

export const MAX_KURZINFO_COPIES = 25;

export function clampQuantity(n: unknown): number {
  const v = Number(n);
  if (!Number.isFinite(v)) return 1;
  return Math.min(MAX_KURZINFO_COPIES, Math.max(1, Math.floor(v)));
}

export function makeCopyCode(
  index: number,
  randomBytes: (n: number) => Uint8Array,
): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(4);
  let out = "";
  for (let i = 0; i < 4; i++) out += alphabet[bytes[i]! % alphabet.length];
  return `${String(index).padStart(2, "0")}-${out}`;
}

export const PRINT_SIZE_LABELS: Record<string, string> = {
  business_card: "Visitenkarte (85×55 mm)",
  a6: "DIN A6 (105×148 mm)",
  a5: "DIN A5 (148×210 mm)",
};

export const PRINT_LAYOUT_LABELS: Record<string, string> = {
  a4_sheet: "A4-Sammelbogen (Schnittmarken)",
  single_pages: "Einzelseiten (Druckerei)",
};
