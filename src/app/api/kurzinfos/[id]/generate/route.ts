import { NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import QRCode from "qrcode";
import { getSession } from "@/lib/session";
import { requireProfile } from "@/lib/profile";
import { prisma } from "@/lib/db";
import { hashToken, newToken } from "@/lib/crypto";
import { extractTextFromTiptap } from "@/lib/mappe";
import { buildKurzinfoPdf } from "@/lib/pdf";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(_req: Request, ctx: Ctx) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const { id } = await ctx.params;
  const card = await prisma.shortCard.findFirst({
    where: { id, profileId: profile.id },
  });
  if (!card) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const pub = await prisma.portfolioPublication.findFirst({
    where: { profileId: profile.id, status: "published", revokedAt: null },
    orderBy: { publishedAt: "desc" },
  });
  if (!pub) {
    return NextResponse.json(
      { error: "Zuerst Mappe veröffentlichen" },
      { status: 400 },
    );
  }

  const appUrl = process.env.APP_URL ?? "http://localhost:3000";
  const qrRaw = newToken();
  const qrPublic = `${appUrl}/q/${qrRaw}`;
  const dir = path.join(process.cwd(), "uploads", "kurzinfos");
  await mkdir(dir, { recursive: true });
  const svgPath = path.join(dir, `${card.id}.svg`);
  await writeFile(svgPath, await QRCode.toString(qrPublic, { type: "svg" }));

  const qr = await prisma.qrCode.create({
    data: {
      publicationId: pub.id,
      tokenHash: hashToken(qrRaw),
      label: `Kurzinfo: ${card.title}`,
      svgPath,
    },
  });

  const text = extractTextFromTiptap(JSON.parse(card.contentJson));
  const pdfBytes = await buildKurzinfoPdf(card.title, text, card.printSize);
  const pdfPath = path.join(dir, `${card.id}.pdf`);
  await writeFile(pdfPath, pdfBytes);

  const updated = await prisma.shortCard.update({
    where: { id: card.id },
    data: {
      publicationId: pub.id,
      qrCodeId: qr.id,
      pdfPath,
      status: "ready",
      generatedAt: new Date(),
    },
  });

  return NextResponse.json({
    ...updated,
    content_json: JSON.parse(updated.contentJson),
    print_size: updated.printSize,
    qr_url: qrPublic,
  });
}
