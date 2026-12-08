import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import { getSession } from "@/lib/session";
import { requireProfile } from "@/lib/profile";
import { prisma } from "@/lib/db";
import { resolveUploadsPath } from "@/lib/safe-media";

type Ctx = { params: Promise<{ id: string }> };

async function ownedQr(userId: string, id: string) {
  const profile = await requireProfile(userId);
  return prisma.qrCode.findFirst({
    where: {
      id,
      OR: [
        { shortCard: { profileId: profile.id } },
        { publication: { profileId: profile.id } },
      ],
    },
  });
}

export async function PATCH(req: Request, ctx: Ctx) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const qr = await ownedQr(s.userId, id);
  if (!qr) return NextResponse.json({ error: "Not found" }, { status: 404 });

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Ungültiges JSON" }, { status: 400 });
  }

  const data: {
    recipientName?: string | null;
    note?: string | null;
    givenAt?: Date | null;
    status?: string;
  } = {};

  if (body.recipient_name !== undefined || body.recipientName !== undefined) {
    const v = body.recipient_name ?? body.recipientName;
    data.recipientName = v === null || v === "" ? null : String(v).trim().slice(0, 140);
  }
  if (body.note !== undefined) {
    data.note = body.note === null || body.note === "" ? null : String(body.note).trim().slice(0, 1000);
  }
  if (body.given_at !== undefined || body.givenAt !== undefined) {
    const raw = body.given_at ?? body.givenAt;
    if (raw === null || raw === "") data.givenAt = null;
    else {
      const d = new Date(String(raw));
      if (Number.isNaN(d.getTime())) {
        return NextResponse.json({ error: "Ungültiges Datum" }, { status: 400 });
      }
      data.givenAt = d;
    }
  }
  if (body.status !== undefined) {
    const st = String(body.status);
    if (st !== "active" && st !== "paused") {
      return NextResponse.json({ error: "Ungültiger Status" }, { status: 400 });
    }
    data.status = st;
  }

  const updated = await prisma.qrCode.update({
    where: { id: qr.id },
    data,
  });

  return NextResponse.json({
    id: updated.id,
    copy_code: updated.copyCode,
    recipient_name: updated.recipientName,
    given_at: updated.givenAt,
    note: updated.note,
    status: updated.status,
  });
}

export async function GET(req: Request, ctx: Ctx) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const qr = await ownedQr(s.userId, id);
  if (!qr) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const url = new URL(req.url);
  if (url.searchParams.get("svg") === "1" && qr.svgPath) {
    const svgFull = resolveUploadsPath(qr.svgPath);
    if (!svgFull) {
      return NextResponse.json({ error: "SVG nicht gefunden" }, { status: 404 });
    }
    try {
      const svg = await readFile(svgFull, "utf8");
      const name = (qr.copyCode ?? qr.id).replace(/[^a-zA-Z0-9_-]/g, "_");
      return new NextResponse(svg, {
        headers: {
          "content-type": "image/svg+xml; charset=utf-8",
          "content-disposition": `attachment; filename="qr-${name}.svg"`,
          "content-security-policy": "sandbox",
          "x-content-type-options": "nosniff",
        },
      });
    } catch {
      return NextResponse.json({ error: "SVG nicht gefunden" }, { status: 404 });
    }
  }

  return NextResponse.json({
    id: qr.id,
    label: qr.label,
    copy_code: qr.copyCode,
    copy_index: qr.copyIndex,
    recipient_name: qr.recipientName,
    given_at: qr.givenAt,
    note: qr.note,
    status: qr.status,
  });
}
