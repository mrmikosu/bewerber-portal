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

function contentTypeFor(filePath: string) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  if (ext === ".gif") return "image/gif";
  return "image/jpeg";
}

export async function GET() {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const full = resolveProfileOwnedPath(profile.id, profile.qrLogoPath);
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

export async function POST(req: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const form = await req.formData();
  const file = form.get("file");
  const scope = String(form.get("scope") ?? "profile");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Datei erforderlich" }, { status: 400 });
  }
  if (file.size === 0 || file.size > 4_000_000) {
    return NextResponse.json({ error: "Ungültige Bildgröße (max. 4 MB)" }, { status: 400 });
  }

  const buf = Buffer.from(await file.arrayBuffer());
  const ingested = await ingestUploadImage(buf, { maxEdge: 1600, keepAlpha: true });
  if (!ingested) {
    return NextResponse.json(
      { error: "Nur JPG, PNG, WebP oder GIF erlaubt (kein SVG)." },
      { status: 400 },
    );
  }

  const dir = path.join(process.cwd(), "uploads", profile.id, "qr-logos");
  await mkdir(dir, { recursive: true });
  const filename = `logo-${newToken().slice(0, 12)}${ingested.ext}`;
  const full = path.join(dir, filename);
  await writeFile(full, ingested.buffer);
  const relative = toProfileRelative(profile.id, full);

  if (scope === "profile") {
    const oldPath = profile.qrLogoPath;
    await prisma.profile.update({
      where: { id: profile.id },
      data: { qrLogoPath: relative },
    });
    if (oldPath && oldPath !== relative) {
      await safeUnlink(oldPath, { profileId: profile.id });
    }
  }

  // Safe relative reference inside uploads/<profileId>/
  return NextResponse.json({ ok: true, path: relative, has_qr_logo: true });
}

export async function DELETE() {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const oldPath = profile.qrLogoPath;
  await prisma.profile.update({
    where: { id: profile.id },
    data: { qrLogoPath: null },
  });
  await safeUnlink(oldPath, { profileId: profile.id });
  return NextResponse.json({ ok: true, has_qr_logo: false });
}
