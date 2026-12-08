import { NextResponse } from "next/server";
import { writeFile } from "fs/promises";
import path from "path";
import { getSession } from "@/lib/session";
import { requireProfile } from "@/lib/profile";
import { prisma } from "@/lib/db";
import { hashToken, newToken } from "@/lib/crypto";
import {
  isPublishTemplate,
  parseSectionsJson,
  renderMappeHtml,
  type MappeSnapshot,
} from "@/lib/mappe";
import { parseSkillsInput, safeRmDir, safeUnlink, toUploadsRelative } from "@/lib/safe-media";
import { resolvePublicOrigin } from "@/lib/app-config";
import { resolvePubToken } from "@/lib/pub-token";
import { materializeMappeSnapshotMedia } from "@/lib/mappe-snapshot";
import { isPublishStale } from "@/lib/stale-publish";

export async function GET(req: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const pub = await prisma.portfolioPublication.findFirst({
    where: { profileId: profile.id, status: "published", revokedAt: null },
    orderBy: { publishedAt: "desc" },
  });
  const origin = await resolvePublicOrigin(req);
  const token = pub ? resolvePubToken(pub) : null;

  return NextResponse.json({
    publication_id: pub?.id ?? null,
    status: pub?.status ?? null,
    published_at: pub?.publishedAt ?? null,
    public_url: token ? `${origin}/m/${token}` : null,
    stale: pub ? isPublishStale(profile.updatedAt, pub.publishedAt) : false,
  });
}

export async function POST(req: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const body = await req.json().catch(() => ({}));
  const rotateToken = Boolean(body.rotate_token ?? body.rotateToken);

  const [careers, docs, refs, existingPub] = await Promise.all([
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
    prisma.portfolioPublication.findFirst({
      where: { profileId: profile.id, status: "published", revokedAt: null },
      orderBy: { publishedAt: "desc" },
    }),
  ]);

  const existingToken = existingPub ? resolvePubToken(existingPub) : null;
  const reuseExisting = Boolean(existingPub && existingToken && !rotateToken);
  const raw = reuseExisting && existingToken ? existingToken : newToken();

  const origin = await resolvePublicOrigin(req);
  const template = isPublishTemplate(profile.publishTemplate)
    ? profile.publishTemplate
    : "dark";
  const sections = parseSectionsJson(profile.publishSectionsJson);

  const {
    publishedDocs,
    snapshotPhotoPath,
    snapshotVideoPath,
    snapshotRefLogos,
    publishedRefs,
  } = await materializeMappeSnapshotMedia({
    profileId: profile.id,
    token: raw,
    photoPath: profile.photoPath,
    videoPath: profile.videoPath,
    documents: docs,
    references: refs,
  });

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
    references: publishedRefs,
    hasPhoto: Boolean(snapshotPhotoPath),
    hasVideo: Boolean(snapshotVideoPath),
    videoCrt: profile.publishVideoCrt !== false,
    template,
    sections,
    documents: publishedDocs.map((d) => ({
      id: d.id,
      title: d.title,
      href: d.href,
      sizeBytes: d.sizeBytes,
    })),
  };

  const html = renderMappeHtml(snapshot, raw, origin);
  const htmlAbs = path.join(process.cwd(), "uploads", "mappen", `${raw}.html`);
  await writeFile(htmlAbs, html, "utf8");
  const htmlPath = toUploadsRelative(htmlAbs);

  const snapshotPayload = JSON.stringify({
    ...snapshot,
    htmlPath,
    documents: publishedDocs,
    snapshotPhotoPath,
    snapshotVideoPath,
    snapshotVideoMime: profile.videoMime ?? null,
    snapshotRefLogos,
  });

  let pub;
  if (reuseExisting && existingPub) {
    pub = await prisma.portfolioPublication.update({
      where: { id: existingPub.id },
      data: {
        publicToken: raw,
        snapshotJson: snapshotPayload,
        publishedAt: new Date(),
      },
    });
  } else {
    // Rotate: revoke prior publications & clean up their snapshot files
    const prior = await prisma.portfolioPublication.findMany({
      where: { profileId: profile.id, status: "published" },
    });
    await prisma.portfolioPublication.updateMany({
      where: { profileId: profile.id, status: "published" },
      data: { status: "revoked", revokedAt: new Date() },
    });

    pub = await prisma.portfolioPublication.create({
      data: {
        profileId: profile.id,
        tokenHash: hashToken(raw),
        publicToken: raw,
        status: "published",
        snapshotJson: snapshotPayload,
      },
    });

    for (const old of prior) {
      const oldTok = resolvePubToken(old);
      if (oldTok && oldTok !== raw) {
        await safeUnlink(path.join(process.cwd(), "uploads", "mappen", `${oldTok}.html`));
        await safeRmDir(path.join(process.cwd(), "uploads", "mappen", oldTok));
      }
    }
  }

  return NextResponse.json({
    publication_id: pub.id,
    public_url: `${origin}/m/${raw}`,
    published_at: pub.publishedAt,
    rotated: !reuseExisting && Boolean(existingPub),
    status: "published",
  });
}
