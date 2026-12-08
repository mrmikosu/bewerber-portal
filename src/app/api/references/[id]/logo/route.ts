import { NextResponse } from "next/server";
import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import { getSession } from "@/lib/session";
import { requireProfile } from "@/lib/profile";
import { prisma } from "@/lib/db";
import { newToken } from "@/lib/crypto";
import { ingestUploadImage } from "@/lib/image-ingest";
import {
  resolveProfileOwnedPath,
  safeUnlink,
  toProfileRelative,
} from "@/lib/safe-media";

type Ctx = { params: Promise<{ id: string }> };

function contentTypeFor(filePath: string) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  if (ext === ".gif") return "image/gif";
  return "image/jpeg";
}

export async function GET(_req: Request, ctx: Ctx) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const { id } = await ctx.params;
  const row = await prisma.reference.findFirst({
    where: { id, profileId: profile.id },
  });
  const full = resolveProfileOwnedPath(profile.id, row?.logoPath);
  if (!full) {
    return NextResponse.json({ error: "Kein Logo" }, { status: 404 });
  }
  try {
    const bytes = await readFile(full);
    return new NextResponse(bytes, {
      headers: {
        "content-type": contentTypeFor(full),
        "cache-control": "private, no-cache, must-revalidate",
        "x-content-type-options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "Logo nicht gefunden" }, { status: 404 });
  }
}

export async function POST(req: Request, ctx: Ctx) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const { id } = await ctx.params;
  const row = await prisma.reference.findFirst({
    where: { id, profileId: profile.id },
  });
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Datei erforderlich" }, { status: 400 });
  }
  if (file.size === 0 || file.size > 2_000_000) {
    return NextResponse.json({ error: "Ungültige Bildgröße (max. 2 MB)" }, { status: 400 });
  }
  const buf = Buffer.from(await file.arrayBuffer());
  const ingested = await ingestUploadImage(buf, { maxEdge: 1600, keepAlpha: true });
  if (!ingested) {
    return NextResponse.json(
      { error: "Nur JPG, PNG, WebP oder GIF erlaubt." },
      { status: 400 },
    );
  }

  const dir = path.join(process.cwd(), "uploads", profile.id, "refs");
  await mkdir(dir, { recursive: true });
  const filename = `ref-${id.slice(0, 8)}-${newToken().slice(0, 8)}${ingested.ext}`;
  const full = path.join(dir, filename);
  await writeFile(full, ingested.buffer);
  const relative = toProfileRelative(profile.id, full);

  const oldPath = row.logoPath;
  await prisma.reference.update({
    where: { id },
    data: { logoPath: relative },
  });
  if (oldPath && oldPath !== relative) {
    await safeUnlink(oldPath, { profileId: profile.id });
  }
  return NextResponse.json({ ok: true, has_logo: true });
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const { id } = await ctx.params;
  const row = await prisma.reference.findFirst({
    where: { id, profileId: profile.id },
  });
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await prisma.reference.update({
    where: { id },
    data: { logoPath: null },
  });
  await safeUnlink(row.logoPath, { profileId: profile.id });
  return NextResponse.json({ ok: true });
}
