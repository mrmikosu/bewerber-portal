export const DOT_TYPES = ["square", "rounded", "dot", "classy", "extra-rounded"] as const;
export const CORNER_SQUARE_TYPES = ["square", "extra-rounded", "dot", "classy"] as const;
export const CORNER_DOT_TYPES = ["square", "dot", "extra-rounded"] as const;
export const LOGO_SOURCES = ["none", "photo", "upload"] as const;

export type DotTypeId = (typeof DOT_TYPES)[number];
export type CornerSquareTypeId = (typeof CORNER_SQUARE_TYPES)[number];
export type CornerDotTypeId = (typeof CORNER_DOT_TYPES)[number];
export type LogoSource = (typeof LOGO_SOURCES)[number];

export type QrStyle = {
  fg: string;
  bg: string;
  useGradient: boolean;
  gradientTo: string;
  dotsType: DotTypeId;
  cornersSquareType: CornerSquareTypeId;
  cornersDotType: CornerDotTypeId;
  logoSource: LogoSource;
  logoSize: number;
};

export const DEFAULT_QR_STYLE: QrStyle = {
  fg: "#0f172a",
  bg: "#ffffff",
  useGradient: false,
  gradientTo: "#334155",
  dotsType: "rounded",
  cornersSquareType: "extra-rounded",
  cornersDotType: "dot",
  logoSource: "none",
  logoSize: 0.22,
};

export function isHexColor(v: unknown): v is string {
  return typeof v === "string" && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(v);
}

function pick<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  return typeof v === "string" && (allowed as readonly string[]).includes(v)
    ? (v as T)
    : fallback;
}

export function parseQrStyle(raw: unknown): QrStyle {
  let obj: Record<string, unknown> = {};
  if (typeof raw === "string") {
    try {
      obj = JSON.parse(raw || "{}") as Record<string, unknown>;
    } catch {
      obj = {};
    }
  } else if (raw && typeof raw === "object") {
    obj = raw as Record<string, unknown>;
  }

  const logoSize = Number(obj.logoSize);
  return {
    fg: isHexColor(obj.fg) ? obj.fg : DEFAULT_QR_STYLE.fg,
    bg: isHexColor(obj.bg) ? obj.bg : DEFAULT_QR_STYLE.bg,
    useGradient: Boolean(obj.useGradient),
    gradientTo: isHexColor(obj.gradientTo) ? obj.gradientTo : DEFAULT_QR_STYLE.gradientTo,
    dotsType: pick(obj.dotsType, DOT_TYPES, DEFAULT_QR_STYLE.dotsType),
    cornersSquareType: pick(
      obj.cornersSquareType,
      CORNER_SQUARE_TYPES,
      DEFAULT_QR_STYLE.cornersSquareType,
    ),
    cornersDotType: pick(
      obj.cornersDotType,
      CORNER_DOT_TYPES,
      DEFAULT_QR_STYLE.cornersDotType,
    ),
    logoSource: pick(obj.logoSource, LOGO_SOURCES, DEFAULT_QR_STYLE.logoSource),
    logoSize: Number.isFinite(logoSize)
      ? Math.min(0.28, Math.max(0.12, logoSize))
      : DEFAULT_QR_STYLE.logoSize,
  };
}

export function styleToJson(style: QrStyle): string {
  return JSON.stringify(style);
}

/** Relative luminance for contrast hint (0–1). */
export function relativeLuminance(hex: string): number {
  const h = hex.replace("#", "");
  const full =
    h.length === 3
      ? h
          .split("")
          .map((c) => c + c)
          .join("")
      : h;
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  const lin = (c: number) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function contrastRatio(c1: string, c2: string): number {
  const L1 = relativeLuminance(c1);
  const L2 = relativeLuminance(c2);
  const lighter = Math.max(L1, L2);
  const darker = Math.min(L1, L2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function contrastOk(fg: string, bg: string): boolean {
  return contrastRatio(fg, bg) >= 3.2;
}

export function getQrContrastWarning(style: QrStyle): string | null {
  const bgLum = relativeLuminance(style.bg);
  const fgLum = relativeLuminance(style.fg);
  if (fgLum > bgLum) {
    return "Invertierter QR-Code (hell auf dunkel) – manche Scanner erkennen dunkle Module auf hellem Hintergrund deutlich zuverlässiger.";
  }
  if (!contrastOk(style.fg, style.bg)) {
    return "Geringer Kontrast zwischen Vorder- und Hintergrund – für sicheren Druckscan dunklere Vordergrundfarbe wählen.";
  }
  if (style.useGradient) {
    if (relativeLuminance(style.gradientTo) > bgLum) {
      return "Verlaufs-Zielfarbe ist heller als der Hintergrund – Scanner-Erkennung kann leiden.";
    }
    if (!contrastOk(style.gradientTo, style.bg)) {
      return "Verlaufs-Zielfarbe hat zu wenig Kontrast zum Hintergrund.";
    }
  }
  return null;
}

export type LogoPaths = {
  photoPath?: string | null;
  qrLogoPath?: string | null;
};

export function resolveLogoPath(style: QrStyle, paths: LogoPaths): string | null {
  if (style.logoSource === "photo") return paths.photoPath ?? null;
  if (style.logoSource === "upload") return paths.qrLogoPath ?? null;
  return null;
}
