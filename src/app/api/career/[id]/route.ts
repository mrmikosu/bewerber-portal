import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { requireProfile } from "@/lib/profile";
import { prisma } from "@/lib/db";
import { parseCareerKind, toCareerPublic } from "@/lib/career";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, ctx: Ctx) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const { id } = await ctx.params;
  const existing = await prisma.careerEntry.findFirst({
    where: { id, profileId: profile.id },
  });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Ungültiges JSON" }, { status: 400 });
  }

  const employer =
    body.employer !== undefined
      ? String(body.employer ?? "").trim()
      : existing.employer;
  const position =
    body.position !== undefined
      ? String(body.position ?? "").trim()
      : existing.position;
  if (!employer || !position) {
    return NextResponse.json(
      { error: "Arbeitgeber/Einrichtung und Position sind erforderlich." },
      { status: 400 },
    );
  }

  const kind = parseCareerKind(body.kind ?? existing.kind);
  const isHighestDegree =
    kind === "education"
      ? body.isHighestDegree !== undefined
        ? Boolean(body.isHighestDegree)
        : existing.isHighestDegree
      : false;

  if (isHighestDegree) {
    await prisma.careerEntry.updateMany({
      where: {
        profileId: profile.id,
        isHighestDegree: true,
        NOT: { id },
      },
      data: { isHighestDegree: false },
    });
  }

  const isCurrent =
    body.isCurrent !== undefined ? Boolean(body.isCurrent) : existing.isCurrent;
  const endDate = isCurrent
    ? null
    : body.endDate !== undefined
      ? String(body.endDate ?? "").trim() || null
      : existing.endDate;

  const updated = await prisma.careerEntry.update({
    where: { id },
    data: {
      kind,
      employer,
      position,
      location:
        body.location !== undefined
          ? String(body.location ?? "").trim() || null
          : existing.location,
      startDate:
        body.startDate !== undefined
          ? String(body.startDate)
          : existing.startDate,
      endDate,
      isCurrent,
      featured:
        body.featured !== undefined ? Boolean(body.featured) : existing.featured,
      isHighestDegree,
      description:
        body.description !== undefined
          ? String(body.description ?? "").trim() || null
          : existing.description,
    },
  });

  return NextResponse.json(toCareerPublic(updated));
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const { id } = await ctx.params;
  await prisma.careerEntry.deleteMany({ where: { id, profileId: profile.id } });
  return new NextResponse(null, { status: 204 });
}
