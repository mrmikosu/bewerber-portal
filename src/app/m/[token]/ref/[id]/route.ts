import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/db";
import { hashToken } from "@/lib/crypto";
import { publicMediaGoneResponse, resolveUploadsPath } from "@/lib/safe-media";

type Ctx = { params: Promise<{ token: string; id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  const { token, id } = await ctx.params;
  if (token.length < 16 || !id) {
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

  let logoPath: string | null = null;
  try {
    const snap = JSON.parse(pub.snapshotJson) as {
      snapshotRefLogos?: Record<string, string>;
    };
    logoPath = snap.snapshotRefLogos?.[id] ?? null;
  } catch {
    /* ignore */
  }
  if (!logoPath) {
    return publicMediaGoneResponse(404, "missing");
  }

  const resolved = resolveUploadsPath(logoPath);
  if (!resolved) {
    return publicMediaGoneResponse(404, "missing");
  }

  try {
    const bytes = await readFile(resolved);
    const ext = path.extname(resolved).toLowerCase();
    const type =
      ext === ".png"
        ? "image/png"
        : ext === ".webp"
          ? "image/webp"
          : ext === ".gif"
            ? "image/gif"
            : "image/jpeg";
    return new NextResponse(bytes, {
      headers: {
        "content-type": type,
        "cache-control": "public, max-age=300",
        "x-content-type-options": "nosniff",
        "x-robots-tag": "noindex, nofollow, noarchive",
      },
    });
  } catch {
    return publicMediaGoneResponse(404, "missing");
  }
}
