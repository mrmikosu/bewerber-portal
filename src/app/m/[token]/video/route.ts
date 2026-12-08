import { prisma } from "@/lib/db";
import { hashToken } from "@/lib/crypto";
import { streamFileWithRange } from "@/lib/stream-media";
import { publicMediaGoneResponse, resolveUploadsPath } from "@/lib/safe-media";

type Ctx = { params: Promise<{ token: string }> };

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

  let snapVideoPath: string | null = null;
  let snapVideoMime: string | null = null;
  try {
    const snap = JSON.parse(pub.snapshotJson) as {
      snapshotVideoPath?: string | null;
      snapshotVideoMime?: string | null;
    };
    snapVideoPath = snap.snapshotVideoPath ?? null;
    snapVideoMime = snap.snapshotVideoMime ?? null;
  } catch {
    /* ignore */
  }

  // Snapshot-only: never fall back to live profile media
  const resolved = resolveUploadsPath(snapVideoPath);
  if (!resolved) {
    return publicMediaGoneResponse(404, "missing");
  }

  try {
    return await streamFileWithRange(
      resolved,
      snapVideoMime ?? "video/mp4",
      req.headers.get("range"),
      {
        "cache-control": "public, max-age=300",
        "x-robots-tag": "noindex, nofollow, noarchive",
      },
    );
  } catch {
    return publicMediaGoneResponse(404, "missing");
  }
}
