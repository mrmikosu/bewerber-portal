import { readFile } from "fs/promises";
import sharp from "sharp";
import type { KurzinfoTemplateId } from "@/lib/kurzinfo-templates";
import type { PrintSizeId } from "@/lib/pdf";
import { resolveProfileOwnedPath } from "@/lib/safe-media";

export type PhotoVariant = {
  shape: "circle" | "rect";
  /** width / height */
  aspect: number;
  gray: boolean;
  /** longest pixel edge of the prepared image (~300 dpi at print size) */
  px: number;
};

export function photoVariantFor(
  templateId: KurzinfoTemplateId,
  sizeId: PrintSizeId,
): PhotoVariant {
  const gray = templateId.startsWith("bw_");
  switch (templateId) {
    case "bw_minimal":
    case "bw_type":
    case "bw_column":
    case "bw_horizon":
    case "bw_ink":
    case "bw_folio":
    case "color_editorial":
    case "color_signal":
    case "color_coral":
    case "color_paper":
      return { shape: "circle", aspect: 1, gray, px: 640 };
    case "bw_frame":
    case "bw_rule":
    case "bw_grid":
    case "color_moss":
    case "color_slate":
      return { shape: "rect", aspect: 0.75, gray, px: 720 };
    case "color_stage":
    case "color_sunset":
      return sizeId === "business_card"
        ? { shape: "rect", aspect: 1.2, gray, px: 720 }
        : { shape: "rect", aspect: 2.6, gray, px: 1800 };
    default:
      return { shape: "rect", aspect: 1, gray, px: 640 };
  }
}

const FACE_Y = 0.36;

export type PreparedPhoto = {
  bytes: Uint8Array;
  format: "png" | "jpg";
  variant: PhotoVariant;
};

export async function preparePrintPhoto(
  src: Uint8Array,
  variant: PhotoVariant,
): Promise<PreparedPhoto | null> {
  const width =
    variant.aspect >= 1 ? variant.px : Math.round(variant.px * variant.aspect);
  const height =
    variant.aspect >= 1 ? Math.round(variant.px / variant.aspect) : variant.px;
  try {
    const upright = await sharp(src, { failOn: "none" }).rotate().toBuffer({
      resolveWithObject: true,
    });
    const W = upright.info.width;
    const H = upright.info.height;
    // Application portraits: eyes sit roughly a third from the top
    const targetAspect = width / height;
    let cw = W;
    let ch = Math.round(W / targetAspect);
    if (ch > H) {
      ch = H;
      cw = Math.round(H * targetAspect);
    }
    const left = Math.round((W - cw) / 2);
    const top = Math.min(H - ch, Math.max(0, Math.round(H * FACE_Y - ch / 2)));

    let img = sharp(upright.data)
      .extract({ left, top, width: cw, height: ch })
      .resize(width, height, { fit: "cover" });
    if (variant.gray) img = img.grayscale().normalise();

    if (variant.shape === "circle") {
      const mask = Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><circle cx="${width / 2}" cy="${height / 2}" r="${Math.min(width, height) / 2}" fill="#fff"/></svg>`,
      );
      const base = await img.ensureAlpha().png().toBuffer();
      const bytes = await sharp(base)
        .composite([{ input: mask, blend: "dest-in" }])
        .png()
        .toBuffer();
      return { bytes, format: "png", variant };
    }
    const bytes = await img
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 88, mozjpeg: true })
      .toBuffer();
    return { bytes, format: "jpg", variant };
  } catch {
    return null;
  }
}

export async function loadProfilePhotoBytes(
  profileId: string,
  photoPath: string | null | undefined,
): Promise<Uint8Array | undefined> {
  const resolved = resolveProfileOwnedPath(profileId, photoPath);
  if (!resolved) return undefined;
  try {
    return await readFile(resolved);
  } catch {
    return undefined;
  }
}
