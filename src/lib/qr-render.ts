import { readFile } from "fs/promises";
import path from "path";
import sharp from "sharp";
import {
  QRCodeStyling,
  DotType,
  CornerSquareType,
  CornerDotType,
  ErrorCorrectionLevel,
  GradientType,
} from "@liquid-js/qr-code-styling";
import {
  type QrStyle,
  type LogoPaths,
  resolveLogoPath,
} from "@/lib/qr-style";

function mimeFor(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  if (ext === ".gif") return "image/gif";
  return "image/jpeg";
}

export async function preloadLogoDataUrl(
  style: QrStyle,
  paths: LogoPaths,
): Promise<string | undefined> {
  const logoPath = resolveLogoPath(style, paths);
  if (!logoPath) return undefined;
  try {
    const raw = await readFile(logoPath);
    // Downscale large logos to max 256px PNG so SVG & batch generation stay fast and small
    const resized = await sharp(raw)
      .resize(256, 256, { fit: "inside", withoutEnlargement: true })
      .png()
      .toBuffer();
    return `data:image/png;base64,${resized.toString("base64")}`;
  } catch {
    try {
      const bytes = await readFile(logoPath);
      return `data:${mimeFor(logoPath)};base64,${bytes.toString("base64")}`;
    } catch {
      return undefined;
    }
  }
}

function buildOptions(
  data: string,
  style: QrStyle,
  image?: string,
  size = 512,
) {
  const dotsGradient = style.useGradient
    ? {
        type: GradientType.linear,
        rotation: 0,
        colorStops: [
          { offset: 0, color: style.fg },
          { offset: 1, color: style.gradientTo },
        ],
      }
    : undefined;

  // ISO/IEC 18004 recommends >= 4 modules quiet zone (~7% of QR size)
  const quietMargin = Math.max(20, Math.round(size * 0.07));

  return {
    width: size,
    height: size,
    type: "svg" as const,
    data,
    margin: quietMargin,
    qrOptions: {
      errorCorrectionLevel: ErrorCorrectionLevel.H,
    },
    ...(image ? { image } : {}),
    imageOptions: {
      hideBackgroundDots: true,
      imageSize: style.logoSize,
      margin: image ? 6 : 0,
    },
    dotsOptions: {
      type: style.dotsType as DotType,
      ...(style.useGradient
        ? { gradient: dotsGradient }
        : { color: style.fg }),
    },
    cornersSquareOptions: {
      type: style.cornersSquareType as CornerSquareType,
      color: style.fg,
    },
    cornersDotOptions: {
      type: style.cornersDotType as CornerDotType,
      color: style.fg,
    },
    backgroundOptions: {
      color: style.bg,
    },
  };
}

export async function renderStyledQr(
  data: string,
  style: QrStyle,
  paths: LogoPaths,
  size = 512,
  preloadedImage?: string,
): Promise<{ svg: string; png: Buffer }> {
  const image =
    preloadedImage !== undefined
      ? preloadedImage
      : await preloadLogoDataUrl(style, paths);
  const qr = new QRCodeStyling(buildOptions(data, style, image, size));
  const svg = await qr.serialize();
  if (typeof svg !== "string") {
    throw new Error("QR SVG render failed");
  }
  try {
    const png = await sharp(Buffer.from(svg), { density: 150 }).png().toBuffer();
    return { svg, png };
  } catch {
    // Some hosts lack SVG→raster via sharp/libvips; fall back to plain QR PNG.
    const QRCode = (await import("qrcode")).default;
    const png = await QRCode.toBuffer(data, {
      type: "png",
      width: size,
      margin: 2,
      errorCorrectionLevel: "H",
      color: { dark: style.fg, light: style.bg },
    });
    return { svg, png };
  }
}
