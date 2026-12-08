import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { hashToken } from "@/lib/crypto";

type Ctx = { params: Promise<{ token: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  const { token } = await ctx.params;
  if (token.length < 16) {
    return NextResponse.json({ error: "Invalid" }, { status: 400 });
  }
  const qr = await prisma.qrCode.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { publication: true },
  });
  if (!qr || qr.status !== "active") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.scanEvent.create({
    data: { qrCodeId: qr.id, deviceType: "unknown" },
  });

  // Resolve raw publication token from stored html filename
  const snap = JSON.parse(qr.publication.snapshotJson) as { htmlPath?: string };
  const match = snap.htmlPath?.match(/([a-f0-9]{64})\.html$/i);
  const appUrl = process.env.APP_URL ?? "http://localhost:3000";
  if (!match) {
    return NextResponse.json({ error: "Mappe misconfigured" }, { status: 409 });
  }
  const mappeToken = match[1];
  return NextResponse.redirect(`${appUrl}/m/${mappeToken}?qr=${token}`, 302);
}
