import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import sharp from "sharp";
import { prisma } from "@/lib/db";
import { hashToken } from "@/lib/crypto";
import {
  publicMediaGoneResponse,
  resolveUploadsPath,
  safeHref,
} from "@/lib/safe-media";
import { resolvePublicOrigin } from "@/lib/app-config";

type Ctx = { params: Promise<{ token: string }> };

function escVcard(s: string): string {
  return s
    .replaceAll("\\", "\\\\")
    .replaceAll(";", "\\;")
    .replaceAll(",", "\\,")
    .replaceAll("\r\n", "\\n")
    .replaceAll("\n", "\\n");
}

export async function GET(req: Request, ctx: Ctx) {
  const { token } = await ctx.params;
  if (token.length < 16) {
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

  let snap: {
    firstName?: string;
    lastName?: string;
    headline?: string | null;
    email?: string;
    phone?: string | null;
    street?: string | null;
    postalCode?: string | null;
    city?: string | null;
    country?: string | null;
    websiteUrl?: string | null;
    linkedinUrl?: string | null;
    snapshotPhotoPath?: string | null;
  };
  try {
    snap = JSON.parse(pub.snapshotJson);
  } catch {
    return publicMediaGoneResponse(404, "missing");
  }

  const first = (snap.firstName ?? "").trim();
  const last = (snap.lastName ?? "").trim();
  const full = `${first} ${last}`.trim() || "Kontakt";
  const origin = await resolvePublicOrigin(req);

  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `N:${escVcard(last)};${escVcard(first)};;;`,
    `FN:${escVcard(full)}`,
  ];

  if (snap.headline) {
    lines.push(`TITLE:${escVcard(snap.headline)}`);
  }
  if (snap.email) {
    lines.push(`EMAIL;TYPE=INTERNET,PREF:${escVcard(snap.email)}`);
  }
  if (snap.phone) {
    lines.push(`TEL;TYPE=CELL,VOICE:${escVcard(snap.phone)}`);
  }
  if (snap.street || snap.city || snap.postalCode || snap.country) {
    lines.push(
      `ADR;TYPE=HOME:;;${escVcard(snap.street ?? "")};${escVcard(snap.city ?? "")};;${escVcard(snap.postalCode ?? "")};${escVcard(snap.country ?? "")}`,
    );
  }
  if (origin) {
    lines.push(`URL;TYPE=Bewerbungsmappe:${escVcard(`${origin}/m/${token}`)}`);
  }
  const web = safeHref(snap.websiteUrl);
  if (web) lines.push(`URL:${escVcard(web)}`);
  const li = safeHref(snap.linkedinUrl);
  if (li) lines.push(`URL;TYPE=LinkedIn:${escVcard(li)}`);

  const photoPath = resolveUploadsPath(snap.snapshotPhotoPath);
  if (photoPath) {
    try {
      const raw = await readFile(photoPath);
      const jpeg = await sharp(raw, { failOn: "none" })
        .rotate()
        .resize(200, 200, { fit: "cover" })
        .jpeg({ quality: 85 })
        .toBuffer();
      lines.push(`PHOTO;ENCODING=b;TYPE=JPEG:${jpeg.toString("base64")}`);
    } catch {
      /* skip photo */
    }
  }

  lines.push("END:VCARD");

  const asciiName = full.replace(/[^\w.\- ]+/g, "_").trim() || "kontakt";
  const vcf = `${lines.join("\r\n")}\r\n`;

  return new NextResponse(vcf, {
    headers: {
      "content-type": "text/vcard; charset=utf-8",
      "content-disposition": `attachment; filename="${asciiName}.vcf"; filename*=UTF-8''${encodeURIComponent(full + ".vcf")}`,
      "x-content-type-options": "nosniff",
      "x-robots-tag": "noindex, nofollow, noarchive",
      "cache-control": "private, no-cache",
    },
  });
}
