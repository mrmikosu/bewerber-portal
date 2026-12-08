import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/db";
import { hashToken } from "@/lib/crypto";
import { publicMediaGoneResponse, resolveUploadsPath } from "@/lib/safe-media";

type Ctx = { params: Promise<{ token: string }> };

export async function GET(_req: Request, ctx: Ctx) {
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

  let snapPhotoPath: string | null = null;
  try {
    const snap = JSON.parse(pub.snapshotJson) as { snapshotPhotoPath?: string | null };
    snapPhotoPath = snap.snapshotPhotoPath ?? null;
  } catch {
    /* ignore */
  }
  // Snapshot-only: never fall back to live profile media
  if (!snapPhotoPath) {
    return publicMediaGoneResponse(404, "missing");
  }

  const resolved = resolveUploadsPath(snapPhotoPath);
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
