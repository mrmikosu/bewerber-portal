import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { requireProfile } from "@/lib/profile";
import { prisma } from "@/lib/db";

export async function GET() {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);

  const items = await prisma.qrCode.findMany({
    where: {
      OR: [
        { shortCard: { profileId: profile.id } },
        { publication: { profileId: profile.id } },
      ],
    },
    orderBy: [{ createdAt: "desc" }],
    include: {
      shortCard: { select: { id: true, title: true } },
      _count: { select: { scanEvents: true } },
    },
  });

  return NextResponse.json({
    items: items.map((q) => ({
      id: q.id,
      label: q.label,
      copy_code: q.copyCode,
      copy_index: q.copyIndex,
      status: q.status,
      short_card_id: q.shortCardId,
      short_card_title: q.shortCard?.title ?? null,
      recipient_name: q.recipientName,
      given_at: q.givenAt,
      note: q.note,
      scan_count: q._count.scanEvents,
      created_at: q.createdAt,
      has_svg: Boolean(q.svgPath),
    })),
  });
}
