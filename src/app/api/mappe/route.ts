import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { requireProfile } from "@/lib/profile";
import { prisma } from "@/lib/db";
import { hashToken, newToken } from "@/lib/crypto";
import { renderMappeHtml, type MappeSnapshot } from "@/lib/mappe";
import { mkdir, writeFile } from "fs/promises";
import path from "path";

export async function GET() {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const pub = await prisma.portfolioPublication.findFirst({
    where: { profileId: profile.id, status: "published", revokedAt: null },
    orderBy: { publishedAt: "desc" },
  });
  return NextResponse.json({
    publication_id: pub?.id ?? null,
    status: pub?.status ?? null,
    published_at: pub?.publishedAt ?? null,
  });
}

export async function POST() {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const careers = await prisma.careerEntry.findMany({
    where: { profileId: profile.id },
    orderBy: { startDate: "desc" },
  });

  const snapshot: MappeSnapshot = {
    firstName: profile.firstName,
    lastName: profile.lastName,
    email: s.email,
    phone: profile.phone,
    city: profile.city,
    shortBio: profile.shortBio,
    careers: careers.map((c) => ({
      employer: c.employer,
      position: c.position,
      description: c.description,
    })),
    hasVideo: Boolean(profile.videoPath),
  };

  const raw = newToken();
  const appUrl = process.env.APP_URL ?? "http://localhost:3000";
  const html = renderMappeHtml(snapshot, raw, appUrl);
  const dir = path.join(process.cwd(), "uploads", "mappen");
  await mkdir(dir, { recursive: true });
  const htmlPath = path.join(dir, `${raw}.html`);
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
      snapshotJson: JSON.stringify({ ...snapshot, htmlPath }),
    },
  });

  return NextResponse.json({
    publication_id: pub.id,
    public_url: `${appUrl}/m/${raw}`,
    status: "published",
  });
}
