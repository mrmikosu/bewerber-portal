import { NextResponse } from "next/server";
import { createWriteStream } from "fs";
import { mkdir, open, rename, stat } from "fs/promises";
import path from "path";
import { Readable } from "stream";
import { pipeline } from "stream/promises";
import { getSession } from "@/lib/session";
import { requireProfile } from "@/lib/profile";
import { prisma } from "@/lib/db";
import { newToken } from "@/lib/crypto";
import {
  detectSafeVideo,
  resolveProfileOwnedPath,
  safeUnlink,
  toProfileRelative,
} from "@/lib/safe-media";
import { streamFileWithRange } from "@/lib/stream-media";

export async function GET(req: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const url = new URL(req.url);
  const videoFull = resolveProfileOwnedPath(profile.id, profile.videoPath);

  if (url.searchParams.get("stream") === "1") {
    if (!videoFull) {
      return new NextResponse("Not found", { status: 404 });
    }
    return streamFileWithRange(
      videoFull,
      profile.videoMime ?? "video/mp4",
      req.headers.get("range"),
      { "cache-control": "private, no-cache" },
    );
  }

  let sizeBytes: number | null = null;
  let present = false;
  if (videoFull) {
    try {
      const st = await stat(videoFull);
      sizeBytes = st.size;
      present = true;
    } catch {
      present = false;
    }
  }

  return NextResponse.json({
    video: present
      ? {
          mime: profile.videoMime,
          present: true,
          size_bytes: sizeBytes,
        }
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
    return NextResponse.json({ error: "Datei erforderlich" }, { status: 400 });
  }
  if (file.size === 0 || file.size > 100_000_000) {
    return NextResponse.json(
      { error: "Ungültige Videogröße (max. 100 MB)" },
      { status: 400 },
    );
  }

  const dir = path.join(process.cwd(), "uploads", profile.id);
  await mkdir(dir, { recursive: true });
  const tmpName = `video-tmp-${newToken().slice(0, 12)}`;
  const tmpPath = path.join(dir, tmpName);

  try {
    const webStream = file.stream();
    await pipeline(
      Readable.fromWeb(webStream as import("stream/web").ReadableStream),
      createWriteStream(tmpPath),
    );

    const head = Buffer.alloc(8192);
    const fh = await open(tmpPath, "r");
    try {
      await fh.read(head, 0, head.length, 0);
    } finally {
      await fh.close();
    }

    const detected = await detectSafeVideo(head, file.type);
    if (!detected) {
      await safeUnlink(tmpPath);
      return NextResponse.json(
        { error: "Nur MP4, WebM, MOV oder OGG Videos erlaubt." },
        { status: 400 },
      );
    }

    const filename = `video-${newToken().slice(0, 12)}${detected.ext}`;
    const full = path.join(dir, filename);
    await rename(tmpPath, full);
    const relative = toProfileRelative(profile.id, full);
    const st = await stat(full);

    const oldPath = profile.videoPath;
    await prisma.profile.update({
      where: { id: profile.id },
      data: { videoPath: relative, videoMime: detected.mime },
    });
    if (oldPath && oldPath !== relative) {
      await safeUnlink(oldPath, { profileId: profile.id });
    }
    return NextResponse.json({
      ok: true,
      mime: detected.mime,
      size_bytes: st.size,
    });
  } catch {
    await safeUnlink(tmpPath);
    return NextResponse.json({ error: "Video-Upload fehlgeschlagen" }, { status: 500 });
  }
}

export async function DELETE() {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const oldPath = profile.videoPath;
  await prisma.profile.update({
    where: { id: profile.id },
    data: { videoPath: null, videoMime: null },
  });
  await safeUnlink(oldPath, { profileId: profile.id });
  return NextResponse.json({ ok: true });
}
