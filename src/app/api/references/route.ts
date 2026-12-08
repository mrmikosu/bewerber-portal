import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { requireProfile } from "@/lib/profile";
import { prisma } from "@/lib/db";
import { normalizeExternalUrl } from "@/lib/safe-media";
import { MAX_REFERENCES, toReferencePublic } from "@/lib/references";

export async function GET() {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const items = await prisma.reference.findMany({
    where: { profileId: profile.id },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  return NextResponse.json({ items: items.map(toReferencePublic) });
}

export async function POST(req: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const count = await prisma.reference.count({ where: { profileId: profile.id } });
  if (count >= MAX_REFERENCES) {
    return NextResponse.json(
      { error: `Maximal ${MAX_REFERENCES} Referenzen` },
      { status: 400 },
    );
  }

  const body = await req.json().catch(() => ({}));
  const name = String(body.name ?? "").trim().slice(0, 120);
  if (!name) {
    return NextResponse.json({ error: "Name erforderlich" }, { status: 400 });
  }
  const role = String(body.role ?? "").trim().slice(0, 160) || null;
  let url: string | null = null;
  if (body.url !== undefined && body.url !== null && String(body.url).trim()) {
    const res = normalizeExternalUrl(body.url);
    if (!res.ok) {
      return NextResponse.json({ error: `URL: ${res.error}` }, { status: 400 });
    }
    url = res.value;
  }

  const max = await prisma.reference.aggregate({
    where: { profileId: profile.id },
    _max: { sortOrder: true },
  });
  const item = await prisma.reference.create({
    data: {
      profileId: profile.id,
      name,
      role,
      url,
      sortOrder: (max._max.sortOrder ?? -1) + 1,
    },
  });
  return NextResponse.json(toReferencePublic(item), { status: 201 });
}

export async function PATCH(req: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const body = await req.json().catch(() => ({}));
  const ids: unknown = body.ordered_ids ?? body.orderedIds;
  if (!Array.isArray(ids) || !ids.every((x) => typeof x === "string")) {
    return NextResponse.json({ error: "ordered_ids erforderlich" }, { status: 400 });
  }
  const owned = await prisma.reference.findMany({
    where: { profileId: profile.id },
    select: { id: true },
  });
  const ownedSet = new Set(owned.map((r) => r.id));
  if (ids.length !== owned.length || ids.some((id) => !ownedSet.has(id as string))) {
    return NextResponse.json({ error: "Ungültige Reihenfolge" }, { status: 400 });
  }
  await prisma.$transaction(
    (ids as string[]).map((id, i) =>
      prisma.reference.update({ where: { id }, data: { sortOrder: i } }),
    ),
  );
  return NextResponse.json({ ok: true });
}
