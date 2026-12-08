import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import { prisma } from "@/lib/db";
import { hashToken } from "@/lib/crypto";

type Ctx = { params: Promise<{ token: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  const { token } = await ctx.params;
  const pub = await prisma.portfolioPublication.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { profile: true },
  });
  if (!pub || pub.status !== "published" || !pub.profile.videoPath) {
    return new NextResponse("Not found", { status: 404 });
  }
  const bytes = await readFile(pub.profile.videoPath);
  return new NextResponse(bytes, {
    headers: {
      "content-type": pub.profile.videoMime ?? "video/mp4",
    },
  });
}
