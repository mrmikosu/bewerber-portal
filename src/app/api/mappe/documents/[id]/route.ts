import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import { getSession } from "@/lib/session";
import { requireProfile } from "@/lib/profile";
import { prisma } from "@/lib/db";
import { resolveProfileOwnedPath, safeUnlink } from "@/lib/safe-media";
import { contentDisposition } from "@/lib/http-media";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const { id } = await ctx.params;
  const doc = await prisma.portfolioDocument.findFirst({
    where: { id, profileId: profile.id },
  });
  if (!doc) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const full = resolveProfileOwnedPath(profile.id, doc.filePath);
  if (!full) return NextResponse.json({ error: "Datei nicht gefunden" }, { status: 404 });

  try {
    const bytes = await readFile(full);
    const baseName =
      doc.title.replace(/\.pdf$/i, "").replace(/[^\w.\- äöüÄÖÜß]+/g, "_") ||
      "dokument";
    return new NextResponse(bytes, {
      headers: {
        "content-type": "application/pdf",
        "content-disposition": contentDisposition("inline", baseName, ".pdf"),
        "x-content-type-options": "nosniff",
        "cache-control": "private, no-cache",
      },
    });
  } catch {
    return NextResponse.json({ error: "Datei nicht gefunden" }, { status: 404 });
  }
}

export async function PATCH(req: Request, ctx: Ctx) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const { id } = await ctx.params;
  const doc = await prisma.portfolioDocument.findFirst({
    where: { id, profileId: profile.id },
  });
  if (!doc) return NextResponse.json({ error: "Not found" }, { status: 404 });

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Ungültiges JSON" }, { status: 400 });
  }

  const data: { title?: string; sortOrder?: number } = {};
  if (body.title !== undefined) {
    const title = String(body.title ?? "").trim().slice(0, 120);
    if (!title) {
      return NextResponse.json({ error: "Titel erforderlich" }, { status: 400 });
    }
    data.title = title;
  }
  if (body.sort_order !== undefined) {
    const n = Number(body.sort_order);
    if (!Number.isFinite(n)) {
      return NextResponse.json({ error: "Ungültige Sortierung" }, { status: 400 });
    }
    data.sortOrder = Math.floor(n);
  }
  if (!Object.keys(data).length) {
    return NextResponse.json({ error: "Keine Änderungen" }, { status: 400 });
  }

  const updated = await prisma.portfolioDocument.update({
    where: { id: doc.id },
    data,
  });
  return NextResponse.json({
    id: updated.id,
    title: updated.title,
    size_bytes: updated.sizeBytes,
    sort_order: updated.sortOrder,
  });
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const { id } = await ctx.params;
  const doc = await prisma.portfolioDocument.findFirst({
    where: { id, profileId: profile.id },
  });
  if (!doc) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.portfolioDocument.delete({ where: { id: doc.id } });
  await safeUnlink(doc.filePath, { profileId: profile.id });
  return NextResponse.json({ ok: true });
}
