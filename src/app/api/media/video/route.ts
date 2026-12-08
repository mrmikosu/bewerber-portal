import { NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { getSession } from "@/lib/session";
import { requireProfile } from "@/lib/profile";
import { prisma } from "@/lib/db";
import { newToken } from "@/lib/crypto";

export async function GET() {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  return NextResponse.json({
    video: profile.videoPath
      ? { mime: profile.videoMime, present: true }
      : null,
  });
}

export async function POST(req: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "file required" }, { status: 400 });
  }
  if (!file.type.startsWith("video/") || file.size > 100_000_000) {
    return NextResponse.json({ error: "Ungültiges Video (max 100MB)" }, { status: 400 });
  }
  const dir = path.join(process.cwd(), "uploads", profile.id);
  await mkdir(dir, { recursive: true });
  const filename = `video-${newToken().slice(0, 12)}${path.extname(file.name) || ".mp4"}`;
  const full = path.join(dir, filename);
  await writeFile(full, Buffer.from(await file.arrayBuffer()));
  await prisma.profile.update({
    where: { id: profile.id },
    data: { videoPath: full, videoMime: file.type },
  });
  return NextResponse.json({ ok: true, mime: file.type });
}
