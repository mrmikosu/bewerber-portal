import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { getProfileForUser, requireProfile } from "@/lib/profile";
import { prisma } from "@/lib/db";
import { DEFAULT_QR_STYLE, parseQrStyle, styleToJson } from "@/lib/qr-style";
import { toCareerPublic } from "@/lib/career";
import { normalizeExternalUrl, parseSkillsInput } from "@/lib/safe-media";

function publicProfile(profile: {
  photoPath: string | null;
  videoPath: string | null;
  qrLogoPath: string | null;
  qrStyleJson: string;
  skillsJson: string;
  careers?: Array<{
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
  }>;
  [key: string]: unknown;
}) {
  const {
    photoPath,
    videoPath,
    qrLogoPath,
    qrStyleJson,
    skillsJson,
    careers,
    ...safe
  } = profile;
  return {
    ...safe,
    skills: parseSkillsInput(skillsJson || "[]"),
    has_photo: Boolean(photoPath),
    has_video: Boolean(videoPath),
    has_qr_logo: Boolean(qrLogoPath),
    qr_style: parseQrStyle(qrStyleJson || "{}"),
    careers: (careers ?? []).map(toCareerPublic),
  };
}

export async function GET() {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await getProfileForUser(s.userId);
  if (!profile) return NextResponse.json(null);
  return NextResponse.json(publicProfile(profile));
}

function cleanOptString(v: unknown, maxLen: number): string | null {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  return s ? s.slice(0, maxLen) : null;
}

export async function PATCH(req: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Ungültiges JSON" }, { status: 400 });
  }

  const profile = await requireProfile(s.userId);

  let linkedinUrl = profile.linkedinUrl;
  if (body.linkedinUrl !== undefined) {
    const res = normalizeExternalUrl(body.linkedinUrl);
    if (!res.ok) {
      return NextResponse.json(
        { error: `LinkedIn-URL: ${res.error}` },
        { status: 400 },
      );
    }
    linkedinUrl = res.value;
  }

  let websiteUrl = profile.websiteUrl;
  if (body.websiteUrl !== undefined) {
    const res = normalizeExternalUrl(body.websiteUrl);
    if (!res.ok) {
      return NextResponse.json(
        { error: `Website-URL: ${res.error}` },
        { status: 400 },
      );
    }
    websiteUrl = res.value;
  }

  const firstName =
    body.firstName !== undefined
      ? String(body.firstName ?? "").trim().slice(0, 80)
      : profile.firstName;
  const lastName =
    body.lastName !== undefined
      ? String(body.lastName ?? "").trim().slice(0, 80)
      : profile.lastName;
  if (!firstName || !lastName) {
    return NextResponse.json(
      { error: "Vorname und Nachname sind erforderlich." },
      { status: 400 },
    );
  }

  const data: Record<string, unknown> = {
    firstName,
    lastName,
    headline:
      body.headline !== undefined
        ? cleanOptString(body.headline, 140)
        : profile.headline,
    claimQuote:
      body.claimQuote !== undefined
        ? cleanOptString(body.claimQuote, 220)
        : profile.claimQuote,
    phone:
      body.phone !== undefined ? cleanOptString(body.phone, 50) : profile.phone,
    city:
      body.city !== undefined ? cleanOptString(body.city, 80) : profile.city,
    street:
      body.street !== undefined
        ? cleanOptString(body.street, 120)
        : profile.street,
    postalCode:
      body.postalCode !== undefined
        ? cleanOptString(body.postalCode, 20)
        : profile.postalCode,
    country:
      body.country !== undefined
        ? cleanOptString(body.country, 80)
        : profile.country,
    shortBio:
      body.shortBio !== undefined
        ? cleanOptString(body.shortBio, 4000)
        : profile.shortBio,
    miniBio:
      body.miniBio !== undefined
        ? cleanOptString(body.miniBio, 600)
        : profile.miniBio,
    linkedinUrl,
    websiteUrl,
  };

  if (body.skills !== undefined) {
    data.skillsJson = JSON.stringify(parseSkillsInput(body.skills));
  }

  if (body.qr_style !== undefined || body.qrStyle !== undefined) {
    const style = parseQrStyle(body.qr_style ?? body.qrStyle ?? DEFAULT_QR_STYLE);
    data.qrStyleJson = styleToJson(style);
  }

  const updated = await prisma.profile.update({
    where: { id: profile.id },
    data,
    include: {
      careers: { orderBy: [{ sortOrder: "asc" }, { startDate: "desc" }] },
    },
  });
  return NextResponse.json(publicProfile(updated));
}
