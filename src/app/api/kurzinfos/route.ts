import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { requireProfile } from "@/lib/profile";
import { prisma } from "@/lib/db";

export async function GET() {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const items = await prisma.shortCard.findMany({
    where: { profileId: profile.id },
    orderBy: { createdAt: "desc" },
    include: { qrCode: true },
  });
  return NextResponse.json({
    items: items.map((c) => ({
      ...c,
      content_json: JSON.parse(c.contentJson),
      print_size: c.printSize,
    })),
  });
}

export async function POST(req: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const body = await req.json();
  const printSize = body.print_size ?? body.printSize ?? "a6";
  if (!["business_card", "a6", "a5"].includes(printSize)) {
    return NextResponse.json({ error: "Ungültiges Format" }, { status: 400 });
  }
  const card = await prisma.shortCard.create({
    data: {
      profileId: profile.id,
      title: String(body.title ?? "").trim(),
      contentJson: JSON.stringify(body.content_json ?? body.contentJson ?? { type: "doc", content: [] }),
      printSize,
    },
  });
  return NextResponse.json(
    {
      ...card,
      content_json: JSON.parse(card.contentJson),
      print_size: card.printSize,
    },
    { status: 201 },
  );
}
