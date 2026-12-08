import { NextResponse } from "next/server";
import path from "path";
import { getSession } from "@/lib/session";
import { requireProfile } from "@/lib/profile";
import { prisma } from "@/lib/db";
import { resolveTemplate } from "@/lib/kurzinfo-templates";
import { clampQuantity } from "@/lib/kurzinfo-content";
import { parseQrStyle, styleToJson } from "@/lib/qr-style";
import { resolveProfileOwnedPath, safeRmDir } from "@/lib/safe-media";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, ctx: Ctx) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const { id } = await ctx.params;
  const card = await prisma.shortCard.findFirst({
    where: { id, profileId: profile.id },
  });
  if (!card) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const data: {
    printSize?: string;
    printLayout?: string;
    printMode?: string;
    templateId?: string;
    quantity?: number;
    qrStyleJson?: string | null;
    qrLogoPath?: string | null;
  } = {};

  if (body.print_size || body.printSize) {
    const printSize = body.print_size ?? body.printSize;
    if (!["business_card", "a6", "a5"].includes(printSize)) {
      return NextResponse.json({ error: "Ungültiges Format" }, { status: 400 });
    }
    data.printSize = printSize;
  }
  if (body.print_layout || body.printLayout) {
    const pl = body.print_layout ?? body.printLayout;
    if (!["a4_sheet", "single_pages"].includes(pl)) {
      return NextResponse.json({ error: "Ungültiger Druckmodus" }, { status: 400 });
    }
    data.printLayout = pl;
  }
  if (
    body.print_mode !== undefined ||
    body.printMode !== undefined ||
    body.template_id !== undefined ||
    body.templateId !== undefined
  ) {
    const resolved = resolveTemplate(
      body.print_mode ?? body.printMode ?? card.printMode,
      body.template_id ?? body.templateId ?? card.templateId,
    );
    data.printMode = resolved.mode;
    data.templateId = resolved.templateId;
  }
  if (body.quantity !== undefined) {
    data.quantity = clampQuantity(body.quantity);
  }
  if (body.qr_style !== undefined || body.qrStyle !== undefined) {
    const raw = body.qr_style ?? body.qrStyle;
    data.qrStyleJson =
      raw === null ? null : styleToJson(parseQrStyle(raw ?? profile.qrStyleJson));
  }
  if (body.qr_logo_path !== undefined) {
    data.qrLogoPath = resolveProfileOwnedPath(
      profile.id,
      typeof body.qr_logo_path === "string" ? body.qr_logo_path : null,
    );
  }

  const updated = await prisma.shortCard.update({
    where: { id: card.id },
    data,
  });
  return NextResponse.json({
    id: updated.id,
    title: updated.title,
    print_size: updated.printSize,
    print_layout: updated.printLayout,
    print_mode: updated.printMode,
    template_id: updated.templateId,
    quantity: updated.quantity,
    status: updated.status,
    qr_style: updated.qrStyleJson ? parseQrStyle(updated.qrStyleJson) : null,
  });
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const { id } = await ctx.params;

  // Verify ownership BEFORE deleting related QR codes (fixes IDOR)
  const card = await prisma.shortCard.findFirst({
    where: { id, profileId: profile.id },
    select: { id: true },
  });
  if (!card) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.qrCode.updateMany({
    where: { shortCardId: card.id },
    data: { status: "archived", shortCardId: null },
  });
  await prisma.shortCard.delete({ where: { id: card.id } });
  await safeRmDir(path.join(process.cwd(), "uploads", "kurzinfos", card.id));
  return new NextResponse(null, { status: 204 });
}
