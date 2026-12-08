import sharp from "sharp";
import { detectSafeRasterImage } from "@/lib/safe-media";

export type IngestedImage = {
  buffer: Buffer;
  ext: ".jpg" | ".png" | ".webp";
  mime: string;
};

/**
 * Validate + normalize raster uploads: auto-orient, cap longest edge, strip EXIF.
 * Intentionally omits withMetadata() so GPS/camera metadata is not preserved.
 */
export async function ingestUploadImage(
  buf: Buffer,
  opts?: { maxEdge?: number; keepAlpha?: boolean },
): Promise<IngestedImage | null> {
  const detected = await detectSafeRasterImage(buf);
  if (!detected) return null;

  const maxEdge = opts?.maxEdge ?? 1600;
  const keepAlpha = opts?.keepAlpha ?? detected.mime === "image/png";

  const pipeline = sharp(buf, { failOn: "none" })
    .rotate()
    .resize(maxEdge, maxEdge, { fit: "inside", withoutEnlargement: true });

  if (keepAlpha) {
    const out = await pipeline.png().toBuffer();
    return { buffer: out, ext: ".png", mime: "image/png" };
  }

  if (detected.mime === "image/webp") {
    const out = await pipeline.webp({ quality: 85 }).toBuffer();
    return { buffer: out, ext: ".webp", mime: "image/webp" };
  }

  const out = await pipeline.jpeg({ quality: 88, mozjpeg: true }).toBuffer();
  return { buffer: out, ext: ".jpg", mime: "image/jpeg" };
}
