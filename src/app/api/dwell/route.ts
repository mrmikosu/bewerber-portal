import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { hashToken } from "@/lib/crypto";

export async function POST(req: Request) {
  const body = await req.json();
  const publicationToken = String(body.publicationToken ?? "");
  const visitorSession = String(body.visitorSession ?? "");
  const delta = Math.max(0, Math.min(60_000, Number(body.activeMsDelta ?? 0)));
  if (publicationToken.length < 16 || visitorSession.length < 8) {
    return new NextResponse(null, { status: 204 });
  }
  const pub = await prisma.portfolioPublication.findUnique({
    where: { tokenHash: hashToken(publicationToken) },
  });
  if (!pub || pub.status !== "published") {
    return new NextResponse(null, { status: 204 });
  }

  let qrCodeId: string | undefined;
  const qrToken = body.qrToken ? String(body.qrToken) : "";
  if (qrToken.length >= 16) {
    const qr = await prisma.qrCode.findUnique({
      where: { tokenHash: hashToken(qrToken) },
    });
    qrCodeId = qr?.id;
  }

  const visitorHash = hashToken(visitorSession);
  const existing = await prisma.pageSession.findFirst({
    where: {
      publicationId: pub.id,
      visitorHash,
      endedAt: null,
    },
    orderBy: { startedAt: "desc" },
  });

  if (existing) {
    await prisma.pageSession.update({
      where: { id: existing.id },
      data: {
        activeMs: existing.activeMs + delta,
        lastSeenAt: new Date(),
        qrCodeId: qrCodeId ?? existing.qrCodeId,
        endedAt: body.ended ? new Date() : null,
      },
    });
  } else {
    await prisma.pageSession.create({
      data: {
        publicationId: pub.id,
        visitorHash,
        activeMs: delta,
        qrCodeId,
        endedAt: body.ended ? new Date() : null,
      },
    });
  }
  return new NextResponse(null, { status: 204 });
}
