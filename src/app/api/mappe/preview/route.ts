import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { requireProfile } from "@/lib/profile";
import { prisma } from "@/lib/db";
import {
  isPublishTemplate,
  normalizeSections,
  parseSectionsJson,
  renderMappeHtml,
  type MappeSnapshot,
  type PublishSection,
  type PublishTemplate,
} from "@/lib/mappe";
import { parseSkillsInput } from "@/lib/safe-media";
import { resolvePublicOrigin } from "@/lib/app-config";

export async function POST(req: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const body = await req.json().catch(() => ({}));

  let template: PublishTemplate = isPublishTemplate(profile.publishTemplate)
    ? profile.publishTemplate
    : "dark";
  if (body.template !== undefined) {
    if (!isPublishTemplate(body.template)) {
      return NextResponse.json({ error: "Ungültige Vorlage" }, { status: 400 });
    }
    template = body.template;
  }

  let sections: PublishSection[] = parseSectionsJson(profile.publishSectionsJson);
  if (body.sections !== undefined) {
    const normalized = normalizeSections(body.sections);
    if (!normalized) {
      return NextResponse.json({ error: "Ungültige Sektionen" }, { status: 400 });
    }
    sections = normalized;
  }
  const videoCrt =
    body.video_crt !== undefined || body.videoCrt !== undefined
      ? Boolean(body.video_crt ?? body.videoCrt)
      : profile.publishVideoCrt !== false;

  const [careers, docs, refs] = await Promise.all([
    prisma.careerEntry.findMany({
      where: { profileId: profile.id },
      orderBy: [{ sortOrder: "asc" }, { startDate: "desc" }],
    }),
    prisma.portfolioDocument.findMany({
      where: { profileId: profile.id },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    prisma.reference.findMany({
      where: { profileId: profile.id },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
  ]);

  const snapshot: MappeSnapshot = {
    firstName: profile.firstName,
    lastName: profile.lastName,
    headline: profile.headline,
    claimQuote: profile.claimQuote,
    skills: parseSkillsInput(profile.skillsJson),
    email: s.email,
    phone: profile.phone,
    city: profile.city,
    street: profile.street,
    postalCode: profile.postalCode,
    country: profile.country,
    shortBio: profile.shortBio,
    linkedinUrl: profile.linkedinUrl,
    websiteUrl: profile.websiteUrl,
    careers: careers.map((c) => ({
      kind: c.kind as "job" | "education" | "project",
      employer: c.employer,
      position: c.position,
      location: c.location,
      description: c.description,
      startDate: c.startDate,
      endDate: c.endDate,
      isCurrent: c.isCurrent,
      featured: c.featured,
      isHighestDegree: c.isHighestDegree,
    })),
    references: refs.map((r) => ({
      id: r.id,
      name: r.name,
      role: r.role,
      url: r.url,
      hasLogo: Boolean(r.logoPath),
      logoHref: r.logoPath ? `/api/references/${r.id}/logo` : null,
    })),
    hasPhoto: Boolean(profile.photoPath),
    hasVideo: Boolean(profile.videoPath),
    videoCrt,
    template,
    sections,
    documents: docs.map((d) => ({
      id: d.id,
      title: d.title,
      href: `#doc-${d.id}`,
      sizeBytes: d.sizeBytes,
    })),
  };

  const origin = await resolvePublicOrigin(req);
  const html = renderMappeHtml(snapshot, "preview", origin, { preview: true });
  return new NextResponse(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}
