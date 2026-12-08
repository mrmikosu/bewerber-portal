import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { requireProfile } from "@/lib/profile";
import { prisma } from "@/lib/db";
import { normalizeExternalUrl, safeUnlink } from "@/lib/safe-media";
import { toReferencePublic } from "@/lib/references";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, ctx: Ctx) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const { id } = await ctx.params;
  const existing = await prisma.reference.findFirst({
    where: { id, profileId: profile.id },
  });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const name =
    body.name !== undefined
      ? String(body.name ?? "").trim().slice(0, 120)
      : existing.name;
  if (!name) {
    return NextResponse.json({ error: "Name erforderlich" }, { status: 400 });
  }
  const role =
    body.role !== undefined
      ? String(body.role ?? "").trim().slice(0, 160) || null
      : existing.role;

  let url = existing.url;
  if (body.url !== undefined) {
    const raw = String(body.url ?? "").trim();
    if (!raw) {
      url = null;
    } else {
      const res = normalizeExternalUrl(raw);
      if (!res.ok) {
        return NextResponse.json({ error: `URL: ${res.error}` }, { status: 400 });
      }
      url = res.value;
    }
  }

  const updated = await prisma.reference.update({
    where: { id },
    data: { name, role, url },
  });
  return NextResponse.json(toReferencePublic(updated));
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const { id } = await ctx.params;
  const existing = await prisma.reference.findFirst({
    where: { id, profileId: profile.id },
  });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await prisma.reference.delete({ where: { id } });
  await safeUnlink(existing.logoPath, { profileId: profile.id });
  return NextResponse.json({ ok: true });
}
