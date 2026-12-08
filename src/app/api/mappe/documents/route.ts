import { NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { getSession } from "@/lib/session";
import { requireProfile } from "@/lib/profile";
import { prisma } from "@/lib/db";
import { newToken } from "@/lib/crypto";
import { isSafePdfBuffer, toProfileRelative } from "@/lib/safe-media";

const MAX_BYTES = 10_000_000;
const MAX_DOCS = 10;

export async function GET() {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const docs = await prisma.portfolioDocument.findMany({
    where: { profileId: profile.id },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  return NextResponse.json({
    documents: docs.map((d) => ({
      id: d.id,
      title: d.title,
      size_bytes: d.sizeBytes,
      mime_type: d.mimeType,
      sort_order: d.sortOrder,
      created_at: d.createdAt,
    })),
  });
}

export async function POST(req: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);

  const count = await prisma.portfolioDocument.count({
    where: { profileId: profile.id },
  });
  if (count >= MAX_DOCS) {
    return NextResponse.json(
      { error: `Maximal ${MAX_DOCS} Dokumente` },
      { status: 400 },
    );
  }

  const form = await req.formData();
  const file = form.get("file");
  const titleRaw = form.get("title");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Datei erforderlich" }, { status: 400 });
  }
  if (file.size === 0 || file.size > MAX_BYTES) {
    return NextResponse.json({ error: "PDF max. 10 MB" }, { status: 400 });
  }

  const buf = Buffer.from(await file.arrayBuffer());
  if (!(await isSafePdfBuffer(buf))) {
    return NextResponse.json(
      { error: "Nur gültige PDF-Dateien erlaubt" },
      { status: 400 },
    );
  }

  const title =
    (typeof titleRaw === "string" && titleRaw.trim()) ||
    file.name.replace(/\.pdf$/i, "") ||
    "Dokument";

  const dir = path.join(process.cwd(), "uploads", profile.id, "docs");
  await mkdir(dir, { recursive: true });
  const filename = `doc-${newToken().slice(0, 12)}.pdf`;
  const full = path.join(dir, filename);
  await writeFile(full, buf);
  const relative = toProfileRelative(profile.id, full);

  const doc = await prisma.portfolioDocument.create({
    data: {
      profileId: profile.id,
      title: title.slice(0, 120),
      filePath: relative,
      mimeType: "application/pdf",
      sizeBytes: buf.length,
      sortOrder: count,
    },
  });

  return NextResponse.json(
    {
      id: doc.id,
      title: doc.title,
      size_bytes: doc.sizeBytes,
      mime_type: doc.mimeType,
      sort_order: doc.sortOrder,
    },
    { status: 201 },
  );
}

/** Reorder: body.ordered_ids = string[] */
export async function PATCH(req: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const body = await req.json().catch(() => ({}));
  const ids: unknown = body.ordered_ids ?? body.orderedIds;
  if (!Array.isArray(ids) || !ids.every((x) => typeof x === "string")) {
    return NextResponse.json({ error: "ordered_ids erforderlich" }, { status: 400 });
  }
  const existing = await prisma.portfolioDocument.findMany({
    where: { profileId: profile.id },
    select: { id: true },
  });
  const allowed = new Set(existing.map((e) => e.id));
  const ordered = (ids as string[]).filter((id) => allowed.has(id));
  await prisma.$transaction(
    ordered.map((id, index) =>
      prisma.portfolioDocument.update({
        where: { id },
        data: { sortOrder: index },
      }),
    ),
  );
  const docs = await prisma.portfolioDocument.findMany({
    where: { profileId: profile.id },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  return NextResponse.json({
    documents: docs.map((d) => ({
      id: d.id,
      title: d.title,
      size_bytes: d.sizeBytes,
      mime_type: d.mimeType,
      sort_order: d.sortOrder,
      created_at: d.createdAt,
    })),
  });
}
