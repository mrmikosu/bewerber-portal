import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { requireProfile } from "@/lib/profile";
import { prisma } from "@/lib/db";
import { resolveTemplate } from "@/lib/kurzinfo-templates";
import { clampQuantity } from "@/lib/kurzinfo-content";
import { steckbriefFromProfile } from "@/lib/kurzinfo-steckbrief";
import { parseQrStyle, styleToJson } from "@/lib/qr-style";
import { resolveProfileOwnedPath } from "@/lib/safe-media";

export async function GET(req: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const printSizeParam = new URL(req.url).searchParams.get("print_size");
  const previewSize = ["business_card", "a6", "a5"].includes(printSizeParam ?? "")
    ? printSizeParam
    : "a6";
  const [items, activePub, careers] = await Promise.all([
    prisma.shortCard.findMany({
      where: { profileId: profile.id },
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { qrCodes: true } } },
    }),
    prisma.portfolioPublication.findFirst({
      where: { profileId: profile.id, status: "published", revokedAt: null },
      orderBy: { publishedAt: "desc" },
      select: { id: true, publishedAt: true },
    }),
    prisma.careerEntry.findMany({
      where: { profileId: profile.id },
      orderBy: [{ sortOrder: "asc" }, { startDate: "desc" }],
    }),
  ]);
  return NextResponse.json({
    items: items.map((c) => ({
      id: c.id,
      title: c.title,
      status: c.status,
      print_size: c.printSize,
      print_layout: c.printLayout,
      print_mode: c.printMode,
      template_id: c.templateId,
      quantity: c.quantity,
      show_photo: c.showPhoto,
      qr_count: c._count.qrCodes,
      generated_at: c.generatedAt,
      has_pdf: Boolean(c.pdfPath),
      qr_style: c.qrStyleJson ? parseQrStyle(c.qrStyleJson) : null,
      has_qr_logo: Boolean(c.qrLogoPath ?? profile.qrLogoPath),
    })),
    profile_preview: steckbriefFromProfile(profile, s.email, careers, previewSize),
    profile_qr_style: parseQrStyle(profile.qrStyleJson),
    has_photo: Boolean(profile.photoPath),
    has_qr_logo: Boolean(profile.qrLogoPath),
    has_published_mappe: Boolean(activePub),
  });
}

export async function POST(req: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const body = await req.json().catch(() => ({}));
  const printSize = body.print_size ?? body.printSize ?? "a6";
  if (!["business_card", "a6", "a5"].includes(printSize)) {
    return NextResponse.json({ error: "Ungültiges Format" }, { status: 400 });
  }
  const printLayoutRaw = body.print_layout ?? body.printLayout ?? "a4_sheet";
  const printLayout =
    printLayoutRaw === "single_pages" ? "single_pages" : "a4_sheet";

  const { mode, templateId } = resolveTemplate(
    body.print_mode ?? body.printMode,
    body.template_id ?? body.templateId,
  );
  const quantity = clampQuantity(body.quantity ?? 1);
  const careers = await prisma.careerEntry.findMany({
    where: { profileId: profile.id },
    orderBy: [{ sortOrder: "asc" }, { startDate: "desc" }],
  });
  const content = steckbriefFromProfile(profile, s.email, careers, printSize);
  const style = parseQrStyle(
    body.qr_style ?? body.qrStyle ?? profile.qrStyleJson,
  );
  const safeCustomLogo = resolveProfileOwnedPath(
    profile.id,
    typeof body.qr_logo_path === "string" ? body.qr_logo_path : null,
  );
  const qrLogoPath = safeCustomLogo ?? profile.qrLogoPath ?? null;

  // Persist last-used QR style as silent seed for next series (no profile UI)
  await prisma.profile.update({
    where: { id: profile.id },
    data: { qrStyleJson: styleToJson(style) },
  });

  const card = await prisma.shortCard.create({
    data: {
      profileId: profile.id,
      title: content.title,
      contentJson: JSON.stringify(content),
      printSize,
      printLayout,
      printMode: mode,
      templateId,
      quantity,
      showPhoto: (body.show_photo ?? body.showPhoto) !== false,
      qrStyleJson: styleToJson(style),
      qrLogoPath,
    },
  });
  return NextResponse.json(
    {
      id: card.id,
      title: card.title,
      status: card.status,
      print_size: card.printSize,
      print_layout: card.printLayout,
      print_mode: card.printMode,
      template_id: card.templateId,
      quantity: card.quantity,
      show_photo: card.showPhoto,
      qr_style: style,
    },
    { status: 201 },
  );
}
