import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { requireProfile } from "@/lib/profile";
import { prisma } from "@/lib/db";

type Ctx = { params: Promise<{ id: string }> };

/** Redirects to QR management filtered by this Kurzinfo series. */
export async function GET(_req: Request, ctx: Ctx) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const { id } = await ctx.params;
  const card = await prisma.shortCard.findFirst({
    where: { id, profileId: profile.id },
    include: { _count: { select: { qrCodes: true } } },
  });
  if (!card) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({
    short_card_id: card.id,
    qr_count: card._count.qrCodes,
    manage_url: `/app/qr?serie=${card.id}`,
  });
}
