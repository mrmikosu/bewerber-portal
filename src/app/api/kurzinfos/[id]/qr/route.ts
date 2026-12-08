import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import { getSession } from "@/lib/session";
import { requireProfile } from "@/lib/profile";
import { prisma } from "@/lib/db";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const { id } = await ctx.params;
  const card = await prisma.shortCard.findFirst({
    where: { id, profileId: profile.id },
    include: { qrCode: true },
  });
  if (!card?.qrCode?.svgPath) {
    return NextResponse.json({ error: "Noch nicht generiert" }, { status: 400 });
  }
  const bytes = await readFile(card.qrCode.svgPath);
  return new NextResponse(bytes, {
    headers: { "content-type": "image/svg+xml" },
  });
}
