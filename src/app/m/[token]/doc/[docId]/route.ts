import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/db";
import { hashToken } from "@/lib/crypto";
import { publicMediaGoneResponse } from "@/lib/safe-media";

type Ctx = { params: Promise<{ token: string; docId: string }> };

export async function GET(req: Request, ctx: Ctx) {
  const { token, docId } = await ctx.params;
  if (token.length < 16 || !docId) {
    return publicMediaGoneResponse(404, "missing");
  }
  const pub = await prisma.portfolioPublication.findUnique({
    where: { tokenHash: hashToken(token) },
  });
  if (!pub) {
    return publicMediaGoneResponse(404, "missing");
  }
  if (pub.status !== "published" || pub.revokedAt) {
    return publicMediaGoneResponse(410, "revoked");
  }

  let meta: { id: string; title?: string; fileName?: string } | undefined;
  try {
    const snap = JSON.parse(pub.snapshotJson) as {
      documents?: Array<{ id: string; title?: string; fileName?: string }>;
    };
    meta = snap.documents?.find((d) => d.id === docId);
  } catch {
    meta = undefined;
  }
  if (!meta) {
    return publicMediaGoneResponse(404, "missing");
  }

  const fileName = path.basename(meta.fileName ?? `${docId}.pdf`);
  const filePath = path.join(
    process.cwd(),
    "uploads",
    "mappen",
    token,
    "docs",
    fileName,
  );

  const url = new URL(req.url);
  const download = url.searchParams.get("download") === "1";
  const qrRaw = url.searchParams.get("qr");

  try {
    const bytes = await readFile(filePath);

    // Record document click event (best-effort, non-blocking failure)
    let qrCodeId: string | null = null;
    if (qrRaw && qrRaw.length >= 16) {
      const qr = await prisma.qrCode.findUnique({
        where: { tokenHash: hashToken(qrRaw) },
        include: { publication: { select: { profileId: true } } },
      });
      if (qr && qr.publication.profileId === pub.profileId) {
        qrCodeId = qr.id;
      }
    }
    await prisma.documentEvent
      .create({
        data: {
          publicationId: pub.id,
          qrCodeId,
          docId: meta.id,
          docTitle: meta.title ?? "Dokument",
          disposition: download ? "download" : "inline",
        },
      })
      .catch(() => {});

    const rawTitle = (meta.title ?? "dokument").replace(/\.pdf$/i, "").trim() || "dokument";
    const asciiTitle = rawTitle.replace(/[^\w.\- ]+/g, "_");
    const utf8Title = encodeURIComponent(`${rawTitle}.pdf`);

    return new NextResponse(bytes, {
      headers: {
        "content-type": "application/pdf",
        "content-disposition": `${download ? "attachment" : "inline"}; filename="${asciiTitle}.pdf"; filename*=UTF-8''${utf8Title}`,
        "x-content-type-options": "nosniff",
        "x-robots-tag": "noindex, nofollow, noarchive",
        "cache-control": "private, no-cache",
      },
    });
  } catch {
    return publicMediaGoneResponse(404, "missing");
  }
}
