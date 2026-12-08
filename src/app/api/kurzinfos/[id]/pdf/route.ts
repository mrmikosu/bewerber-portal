import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import { getSession } from "@/lib/session";
import { requireProfile } from "@/lib/profile";
import { prisma } from "@/lib/db";
import { resolveUploadsPath } from "@/lib/safe-media";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, ctx: Ctx) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const { id } = await ctx.params;
  const card = await prisma.shortCard.findFirst({
    where: { id, profileId: profile.id },
  });
  if (!card) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const pdfFull = resolveUploadsPath(card.pdfPath);
  if (!pdfFull) {
    return NextResponse.json({ error: "Noch nicht generiert" }, { status: 400 });
  }
  try {
    const bytes = await readFile(pdfFull);
    const url = new URL(req.url);
    const download = url.searchParams.get("download") === "1";
    const baseName =
      card.title.replace(/[^\w.\- äöüÄÖÜß]+/g, "_").trim() || "kurzinfo-serie";
    return new NextResponse(bytes, {
      headers: {
        "content-type": "application/pdf",
        "content-disposition": `${download ? "attachment" : "inline"}; filename="${baseName.replace(/[^\x20-\x7e]/g, "_")}.pdf"; filename*=UTF-8''${encodeURIComponent(baseName + ".pdf")}`,
        "x-content-type-options": "nosniff",
        "cache-control": "private, no-cache",
      },
    });
  } catch {
    return NextResponse.json({ error: "PDF-Datei nicht gefunden" }, { status: 404 });
  }
}
