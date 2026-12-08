export const CAREER_KINDS = ["job", "education", "project"] as const;
export type CareerKind = (typeof CAREER_KINDS)[number];

export const CAREER_KIND_LABELS: Record<CareerKind, string> = {
  job: "Beruf",
  education: "Bildung",
  project: "Projekt",
};

export function isCareerKind(v: unknown): v is CareerKind {
  return typeof v === "string" && (CAREER_KINDS as readonly string[]).includes(v);
}

export function parseCareerKind(v: unknown, fallback: CareerKind = "job"): CareerKind {
  return isCareerKind(v) ? v : fallback;
}

/** Best-effort classify for migration of flat legacy entries. */
export function inferCareerKind(employer: string, position: string): CareerKind {
  const hay = `${employer} ${position}`.toLowerCase();
  if (
    /schule|fachhochschul|diplom|studium|bachelor|master|abi|reife|universit|hochschule|ausbildung|lehre/.test(
      hay,
    )
  ) {
    return "education";
  }
  if (/eigenprojekt|projekt|autodidakt|freelance.?projekt/.test(hay)) {
    return "project";
  }
  return "job";
}

export function looksLikeHighestDegree(employer: string, position: string): boolean {
  const hay = `${employer} ${position}`.toLowerCase();
  return /diplom|master|bachelor|magister/.test(hay);
}

export type CareerPublic = {
  id: string;
  kind: CareerKind;
  employer: string;
  position: string;
  location: string | null;
  startDate: string;
  endDate: string | null;
  isCurrent: boolean;
  featured: boolean;
  isHighestDegree: boolean;
  description: string | null;
  sortOrder: number;
};

export function toCareerPublic(c: {
  id: string;
  kind: string;
  employer: string;
  position: string;
  location: string | null;
  startDate: string;
  endDate: string | null;
  isCurrent: boolean;
  featured: boolean;
  isHighestDegree: boolean;
  description: string | null;
  sortOrder: number;
}): CareerPublic {
  return {
    id: c.id,
    kind: parseCareerKind(c.kind),
    employer: c.employer,
    position: c.position,
    location: c.location,
    startDate: c.startDate,
    endDate: c.endDate,
    isCurrent: c.isCurrent,
    featured: c.featured,
    isHighestDegree: c.isHighestDegree,
    description: c.description,
    sortOrder: c.sortOrder,
  };
}
