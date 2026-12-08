import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { requireProfile } from "@/lib/profile";
import { prisma } from "@/lib/db";

export async function GET() {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const items = await prisma.careerEntry.findMany({
    where: { profileId: profile.id },
    orderBy: [{ sortOrder: "asc" }, { startDate: "desc" }],
  });
  return NextResponse.json({ items });
}

export async function POST(req: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const body = await req.json();
  const item = await prisma.careerEntry.create({
    data: {
      profileId: profile.id,
      employer: String(body.employer ?? "").trim(),
      position: String(body.position ?? "").trim(),
      location: body.location ?? null,
      startDate: String(body.startDate ?? ""),
      endDate: body.endDate ?? null,
      isCurrent: Boolean(body.isCurrent),
      description: body.description ?? null,
    },
  });
  return NextResponse.json(item, { status: 201 });
}
