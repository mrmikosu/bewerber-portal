import { NextResponse } from "next/server";
import sharp from "sharp";
import { getSession } from "@/lib/session";
import { requireProfile } from "@/lib/profile";
import { prisma } from "@/lib/db";
import { steckbriefFromProfile } from "@/lib/kurzinfo-steckbrief";
import { resolveTemplate, type KurzinfoTemplateId } from "@/lib/kurzinfo-templates";
import { buildKurzinfoPdf } from "@/lib/pdf";
import { parseQrStyle } from "@/lib/qr-style";
import { renderStyledQr } from "@/lib/qr-render";
import { resolveProfileOwnedPath } from "@/lib/safe-media";
import { loadProfilePhotoBytes } from "@/lib/print-photo";

function escXml(s: string): string {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/** Lightweight first-card PNG for mobile (iframe PDF often fails). */
async function buildPreviewPng(
  title: string,
  subtitle: string,
  qrPng: Uint8Array,
): Promise<Buffer> {
  const qr = await sharp(qrPng).resize(280, 280).png().toBuffer();
  const titleSafe = escXml(title.slice(0, 48));
  const subSafe = escXml((subtitle || "Druckkarte").slice(0, 64));
  const svg = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="620">
      <rect width="420" height="620" fill="#f7f5f1"/>
      <rect x="18" y="18" width="384" height="584" fill="#fff" stroke="#d9d4cb" stroke-width="2"/>
      <text x="40" y="70" font-family="system-ui,sans-serif" font-size="22" font-weight="700" fill="#17202b">${titleSafe}</text>
      <text x="40" y="100" font-family="system-ui,sans-serif" font-size="14" fill="#5a6570">${subSafe}</text>
      <text x="40" y="560" font-family="system-ui,sans-serif" font-size="12" fill="#8a8790">Vorschau · QR scannen</text>
    </svg>`,
  );
  return sharp(svg)
    .composite([{ input: qr, top: 140, left: 70 }])
    .png()
    .toBuffer();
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
  const wantPng = body.format === "png" || body.format === "image";
  const { templateId } = resolveTemplate(
    body.print_mode ?? body.printMode,
    body.template_id ?? body.templateId,
  );
  const careers = await prisma.careerEntry.findMany({
    where: { profileId: profile.id },
    orderBy: [{ sortOrder: "asc" }, { startDate: "desc" }],
  });
  const content = steckbriefFromProfile(profile, s.email, careers, printSize);
  const style = parseQrStyle(body.qr_style ?? body.qrStyle ?? profile.qrStyleJson);
  const showPhoto = (body.show_photo ?? body.showPhoto) !== false;
  const safeCustomLogo = resolveProfileOwnedPath(
    profile.id,
    typeof body.qr_logo_path === "string" ? body.qr_logo_path : null,
  );
  const qrLogoPath = safeCustomLogo ?? resolveProfileOwnedPath(profile.id, profile.qrLogoPath);

  try {
    const { png } = await renderStyledQr(
      "https://preview.local/mappe",
      style,
      {
        photoPath: resolveProfileOwnedPath(profile.id, profile.photoPath),
        qrLogoPath,
      },
    );

    if (wantPng) {
      const previewPng = await buildPreviewPng(
        content.title,
        content.subtitle ?? "",
        png,
      );
      return new NextResponse(new Uint8Array(previewPng), {
        headers: {
          "content-type": "image/png",
          "cache-control": "no-store",
          "x-content-type-options": "nosniff",
        },
      });
    }

    const { bytes, truncated } = await buildKurzinfoPdf(
      content.title,
      content.body,
      printSize,
      templateId as KurzinfoTemplateId,
      png,
      "01-PREV",
      content.subtitle,
      {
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
    return new NextResponse(Buffer.from(bytes), {
      headers: {
        "content-type": "application/pdf",
        "cache-control": "no-store",
        "x-content-type-options": "nosniff",
        ...(truncated ? { "x-pdf-truncated": "1" } : {}),
      },
    });
  } catch (err) {
    console.error("[kurzinfos/preview]", err);
    return NextResponse.json(
      { error: "Druckkarten-Vorschau konnte nicht erzeugt werden." },
      { status: 500 },
    );
  }
}
