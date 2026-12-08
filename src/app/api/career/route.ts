import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { requireProfile } from "@/lib/profile";
import { prisma } from "@/lib/db";
import {
  parseCareerKind,
  toCareerPublic,
  type CareerKind,
} from "@/lib/career";

export async function GET() {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const items = await prisma.careerEntry.findMany({
    where: { profileId: profile.id },
    orderBy: [{ sortOrder: "asc" }, { startDate: "desc" }],
  });
  return NextResponse.json({ items: items.map(toCareerPublic) });
}

export async function POST(req: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const body = await req.json();
  const employer = String(body.employer ?? "").trim();
  const position = String(body.position ?? "").trim();
  if (!employer || !position) {
    return NextResponse.json(
      { error: "Arbeitgeber/Institution und Position nötig" },
      { status: 400 },
    );
  }
  const kind = parseCareerKind(body.kind);
  const featured = Boolean(body.featured);
  const isHighestDegree = kind === "education" && Boolean(body.isHighestDegree);

  const max = await prisma.careerEntry.aggregate({
    where: { profileId: profile.id },
    _max: { sortOrder: true },
  });
  const sortOrder = (max._max.sortOrder ?? -1) + 1;

  if (isHighestDegree) {
    await prisma.careerEntry.updateMany({
      where: { profileId: profile.id, isHighestDegree: true },
      data: { isHighestDegree: false },
    });
  }

  const item = await prisma.careerEntry.create({
    data: {
      profileId: profile.id,
      kind,
      employer,
      position,
      location: body.location ?? null,
      startDate: String(body.startDate ?? ""),
      endDate: body.endDate || null,
      isCurrent: Boolean(body.isCurrent),
      featured,
      isHighestDegree,
      description: body.description ?? null,
      sortOrder,
    },
  });
  return NextResponse.json(toCareerPublic(item), { status: 201 });
}

/** Reorder: body.ordered_ids = string[] */
export async function PATCH(req: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const body = await req.json();
  const ids: unknown = body.ordered_ids ?? body.orderedIds;
  if (!Array.isArray(ids) || !ids.every((x) => typeof x === "string")) {
    return NextResponse.json({ error: "ordered_ids erforderlich" }, { status: 400 });
  }
  const existing = await prisma.careerEntry.findMany({
    where: { profileId: profile.id },
    select: { id: true },
  });
  const allowed = new Set(existing.map((e) => e.id));
  const ordered = (ids as string[]).filter((id) => allowed.has(id));
  await prisma.$transaction(
    ordered.map((id, index) =>
      prisma.careerEntry.update({
        where: { id },
        data: { sortOrder: index },
      }),
    ),
  );
  const items = await prisma.careerEntry.findMany({
    where: { profileId: profile.id },
    orderBy: [{ sortOrder: "asc" }, { startDate: "desc" }],
  });
  return NextResponse.json({ items: items.map(toCareerPublic) });
}

export type { CareerKind };
