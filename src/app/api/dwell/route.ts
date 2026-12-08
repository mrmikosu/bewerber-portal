import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { hashToken } from "@/lib/crypto";
import { clientIpFromRequest, rateLimit } from "@/lib/rate-limit";

const MAX_DELTA_MS = 60_000;
const MAX_SESSION_MS = 7_200_000; // 2 hours cap per session

export async function POST(req: Request) {
  const limited = rateLimit(`dwell:${clientIpFromRequest(req)}`, 120, 60_000);
  if (!limited.ok) {
    return new NextResponse(null, {
      status: 204,
      headers: { "retry-after": String(limited.retryAfterSec) },
    });
  }

  let body: Record<string, unknown>;
  try {
    const text = await req.text();
    body = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return new NextResponse(null, { status: 204 });
  }

  const publicationToken = String(body.publicationToken ?? "");
  const visitorSession = String(body.visitorSession ?? "");
  const rawDelta = Number(body.activeMsDelta ?? 0);
  const delta = Number.isFinite(rawDelta)
    ? Math.max(0, Math.min(MAX_DELTA_MS, Math.round(rawDelta)))
    : 0;
  const ended = Boolean(body.ended);

  if (publicationToken.length < 16 || visitorSession.length < 8) {
    return new NextResponse(null, { status: 204 });
  }

  const pub = await prisma.portfolioPublication.findUnique({
    where: { tokenHash: hashToken(publicationToken) },
    select: { id: true, profileId: true, status: true, revokedAt: true },
  });
  if (!pub || pub.status !== "published" || pub.revokedAt) {
    return new NextResponse(null, { status: 204 });
  }

  // Verify qrCode belongs to the same profile and is active (prevents cross-profile spoofing)
  let qrCodeId: string | undefined;
  const qrToken = body.qrToken ? String(body.qrToken) : "";
  if (qrToken.length >= 16) {
    const qr = await prisma.qrCode.findUnique({
      where: { tokenHash: hashToken(qrToken) },
      include: {
        publication: { select: { profileId: true } },
        shortCard: { select: { profileId: true } },
      },
    });
    const qrProfileId = qr?.shortCard?.profileId ?? qr?.publication.profileId;
    if (qr && qr.status === "active" && qrProfileId === pub.profileId) {
      qrCodeId = qr.id;
    }
  }

  const visitorHash = hashToken(visitorSession);
  const existing = await prisma.pageSession.findFirst({
    where: {
      publicationId: pub.id,
      visitorHash,
      endedAt: null,
    },
    orderBy: { startedAt: "desc" },
    select: { id: true, activeMs: true, qrCodeId: true },
  });

  if (existing) {
    const allowedIncrement = Math.max(
      0,
      Math.min(delta, MAX_SESSION_MS - existing.activeMs),
    );
    await prisma.pageSession.update({
      where: { id: existing.id },
      data: {
        ...(allowedIncrement > 0 ? { activeMs: { increment: allowedIncrement } } : {}),
        lastSeenAt: new Date(),
        qrCodeId: qrCodeId ?? existing.qrCodeId,
        endedAt: ended ? new Date() : null,
      },
    });
  } else if (delta > 0 || ended) {
    await prisma.pageSession.create({
      data: {
        publicationId: pub.id,
        visitorHash,
        activeMs: delta,
        qrCodeId,
        endedAt: ended ? new Date() : null,
      },
    });
  }

  return new NextResponse(null, { status: 204 });
}
