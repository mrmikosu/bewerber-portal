import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { getSession } from "@/lib/session";
import { requireProfile } from "@/lib/profile";
import { prisma } from "@/lib/db";
import { hashToken, newToken } from "@/lib/crypto";
import {
  clampQuantity,
  makeCopyCode,
  PRINT_LAYOUT_LABELS,
  PRINT_SIZE_LABELS,
} from "@/lib/kurzinfo-content";
import { steckbriefFromProfile } from "@/lib/kurzinfo-steckbrief";
import {
  isKurzinfoTemplateId,
  resolveTemplate,
  type KurzinfoTemplateId,
} from "@/lib/kurzinfo-templates";
import { buildKurzinfoSeriesPdf, type PrintLayoutId } from "@/lib/pdf";
import { parseQrStyle, styleToJson } from "@/lib/qr-style";
import { preloadLogoDataUrl, renderStyledQr } from "@/lib/qr-render";
import {
  resolveProfileOwnedPath,
  safeRmDir,
  toUploadsRelative,
} from "@/lib/safe-media";
import { clientIpFromRequest, rateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { loadProfilePhotoBytes } from "@/lib/print-photo";
import { resolvePublicOrigin } from "@/lib/app-config";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: Request, ctx: Ctx) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const limited = rateLimit(
    `generate:${clientIpFromRequest(req)}:${s.userId}`,
    10,
    60_000,
  );
  if (!limited.ok) return rateLimitResponse(limited.retryAfterSec);
  const profile = await requireProfile(s.userId);
  const { id } = await ctx.params;
  const card = await prisma.shortCard.findFirst({
    where: { id, profileId: profile.id },
  });
  if (!card) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const pub = await prisma.portfolioPublication.findFirst({
    where: { profileId: profile.id, status: "published", revokedAt: null },
    orderBy: { publishedAt: "desc" },
  });
  if (!pub) {
    return NextResponse.json(
      { error: "Zuerst Mappe veröffentlichen" },
      { status: 400 },
    );
  }

  const body = await req.json().catch(() => ({}));
  const quantity = clampQuantity(body.quantity ?? card.quantity);
  const resolved = resolveTemplate(
    body.print_mode ?? body.printMode ?? card.printMode,
    body.template_id ?? body.templateId ?? card.templateId,
  );
  const templateId: KurzinfoTemplateId = isKurzinfoTemplateId(resolved.templateId)
    ? resolved.templateId
    : "color_editorial";
  const printSizeRaw = body.print_size ?? body.printSize ?? card.printSize;
  const printSize = ["business_card", "a6", "a5"].includes(printSizeRaw)
    ? printSizeRaw
    : "a6";
  const printLayoutRaw = body.print_layout ?? body.printLayout ?? card.printLayout;
  const printLayout: PrintLayoutId =
    printLayoutRaw === "single_pages" ? "single_pages" : "a4_sheet";
  const showPhotoRaw = body.show_photo ?? body.showPhoto;
  const showPhoto =
    typeof showPhotoRaw === "boolean" ? showPhotoRaw : card.showPhoto;

  const style = parseQrStyle(
    body.qr_style ?? body.qrStyle ?? card.qrStyleJson ?? profile.qrStyleJson,
  );
  const safeCustomLogo = resolveProfileOwnedPath(
    profile.id,
    typeof body.qr_logo_path === "string" ? body.qr_logo_path : null,
  );
  const qrLogoPath =
    safeCustomLogo ??
    resolveProfileOwnedPath(profile.id, card.qrLogoPath) ??
    resolveProfileOwnedPath(profile.id, profile.qrLogoPath);

  const careers = await prisma.careerEntry.findMany({
    where: { profileId: profile.id },
    orderBy: [{ sortOrder: "asc" }, { startDate: "desc" }],
  });
  const content = steckbriefFromProfile(profile, s.email, careers, printSize);

  const origin = await resolvePublicOrigin(req);
  const dir = path.join(process.cwd(), "uploads", "kurzinfos", card.id);
  await safeRmDir(dir);
  await mkdir(dir, { recursive: true });

  // Archive previous QRs (keep ScanEvents); new codes replace active set
  await prisma.qrCode.updateMany({
    where: { shortCardId: card.id, status: "active" },
    data: { status: "archived", shortCardId: null },
  });

  const logoPaths = {
    photoPath: resolveProfileOwnedPath(profile.id, profile.photoPath),
    qrLogoPath,
  };
  // Preload & downscale logo ONCE per series instead of up to 25x
  const preloadedLogo = await preloadLogoDataUrl(style, logoPaths);

  const copies: Array<{
    qrPng: Uint8Array;
    copyCode: string;
    copyIndex: number;
  }> = [];

  for (let i = 1; i <= quantity; i++) {
    const qrRaw = newToken();
    const qrPublic = `${origin}/q/${qrRaw}`;
    const { svg, png } = await renderStyledQr(
      qrPublic,
      style,
      logoPaths,
      512,
      preloadedLogo ?? "",
    );

    // Retry copyCode up to 5 times in case of unique collision
    let copyCode = makeCopyCode(i, (n) => randomBytes(n));
    let created = false;
    for (let attempt = 0; attempt < 5; attempt++) {
      const svgAbs = path.join(dir, `${copyCode}.svg`);
      const svgPath = toUploadsRelative(svgAbs);
      try {
        await prisma.qrCode.create({
          data: {
            publicationId: pub.id,
            shortCardId: card.id,
            tokenHash: hashToken(qrRaw),
            copyCode,
            copyIndex: i,
            label: `${content.title} · Exemplar ${i}`,
            svgPath,
          },
        });
        await writeFile(svgAbs, svg);
        created = true;
        break;
      } catch {
        copyCode = makeCopyCode(i, (n) => randomBytes(n));
      }
    }
    if (!created) {
      throw new Error("Konnte eindeutigen Code nicht erzeugen");
    }
    copies.push({ qrPng: png, copyCode, copyIndex: i });
  }

  const sizeLabel = PRINT_SIZE_LABELS[printSize] ?? printSize;
  const layoutLabel = PRINT_LAYOUT_LABELS[printLayout] ?? printLayout;
  const { bytes: pdfBytes, truncated: pdfTruncated } = await buildKurzinfoSeriesPdf(
    content.title,
    content.body,
    printSize,
    templateId,
    copies,
    `${content.title} · ${quantity} Exemplare · ${sizeLabel} · ${layoutLabel}`,
    {
      subtitle: content.subtitle,
      printLayout,
      degree: content.degree,
      quote: content.quote,
      bio: content.bio,
      facts: content.facts,
      contact: content.contact,
      skills: content.skills,
      photo: showPhoto
        ? await loadProfilePhotoBytes(profile.id, profile.photoPath)
        : undefined,
    },
  );

  await prisma.profile.update({
    where: { id: profile.id },
    data: { qrStyleJson: styleToJson(style) },
  });
  const pdfAbs = path.join(dir, "serie.pdf");
  await writeFile(pdfAbs, pdfBytes);
  const pdfPath = toUploadsRelative(pdfAbs);

  // Prefer profile-relative logo path for storage (not absolute resolved)
  const storedLogo =
    typeof body.qr_logo_path === "string" && body.qr_logo_path.trim()
      ? body.qr_logo_path.trim()
      : profile.qrLogoPath;

  const updated = await prisma.shortCard.update({
    where: { id: card.id },
    data: {
      title: content.title,
      contentJson: JSON.stringify(content),
      publicationId: pub.id,
      pdfPath,
      status: "ready",
      generatedAt: new Date(),
      quantity,
      printMode: resolved.mode,
      templateId,
      printSize,
      printLayout,
      showPhoto,
      qrStyleJson: styleToJson(style),
      qrLogoPath: qrLogoPath ? storedLogo ?? null : null,
    },
  });

  return NextResponse.json({
    id: updated.id,
    title: updated.title,
    status: updated.status,
    quantity: updated.quantity,
    print_size: updated.printSize,
    print_layout: updated.printLayout,
    print_mode: updated.printMode,
    template_id: updated.templateId,
    qr_style: style,
    pdf_url: `/api/kurzinfos/${updated.id}/pdf`,
    truncated: pdfTruncated,
  });
}
