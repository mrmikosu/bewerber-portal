import { parseSkillsInput } from "@/lib/safe-media";
import {
  profileKurzinfoContent,
  type KurzinfoCareerFact,
  type KurzinfoSteckbrief,
  type ProfileKurzinfoSource,
} from "@/lib/kurzinfo-content";

type ProfileLike = {
  firstName: string;
  lastName: string;
  headline?: string | null;
  claimQuote?: string | null;
  city?: string | null;
  shortBio?: string | null;
  miniBio?: string | null;
  phone?: string | null;
  skillsJson?: string | null;
};

type CareerLike = {
  kind: string;
  employer: string;
  position: string;
  location?: string | null;
  startDate: string;
  endDate?: string | null;
  isCurrent: boolean;
  featured: boolean;
  isHighestDegree: boolean;
};

export function steckbriefFromProfile(
  profile: ProfileLike,
  email: string,
  careers: CareerLike[],
  printSize?: string | null,
): KurzinfoSteckbrief {
  const source: ProfileKurzinfoSource = {
    firstName: profile.firstName,
    lastName: profile.lastName,
    headline: profile.headline,
    claimQuote: profile.claimQuote,
    city: profile.city,
    shortBio: profile.shortBio,
    miniBio: profile.miniBio,
    email,
    phone: profile.phone,
    skills: parseSkillsInput(profile.skillsJson || "[]"),
    careers: careers.map(
      (c): KurzinfoCareerFact => ({
        kind: c.kind,
        employer: c.employer,
        position: c.position,
        location: c.location,
        startDate: c.startDate,
        endDate: c.endDate,
        isCurrent: c.isCurrent,
        featured: c.featured,
        isHighestDegree: c.isHighestDegree,
      }),
    ),
    printSize,
  };
  return profileKurzinfoContent(source);
}
