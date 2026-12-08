import { readFile } from "fs/promises";
import path from "path";
import fontkit from "@pdf-lib/fontkit";
import {
  PDFDocument,
  StandardFonts,
  degrees,
  rgb,
  type PDFFont,
  type PDFImage,
  type PDFPage,
  type RGB,
} from "pdf-lib";
import type { KurzinfoTemplateId } from "@/lib/kurzinfo-templates";
import {
  photoVariantFor,
  preparePrintPhoto,
  type PhotoVariant,
} from "@/lib/print-photo";

const MM = 2.83464567;
const A4_W = 210 * MM; // 595.28 pt
const A4_H = 297 * MM; // 841.89 pt
const BLEED_PT = 3 * MM; // 3 mm Druckbeschnitt für Einzelseiten

export type PrintSizeId = "business_card" | "a6" | "a5";
export type PrintLayoutId = "a4_sheet" | "single_pages";

function cardDimensions(printSize: string): {
  w: number;
  h: number;
  sizeId: PrintSizeId;
} {
  switch (printSize) {
    case "business_card":
      return { w: 85 * MM, h: 55 * MM, sizeId: "business_card" };
    case "a5":
      return { w: 148 * MM, h: 210 * MM, sizeId: "a5" };
    default:
      return { w: 105 * MM, h: 148 * MM, sizeId: "a6" };
  }
}

/** Strip invisible zero-width & control chars that break PDF layout. */
function cleanUnicode(text: string): string {
  return text
    .replace(/[\u200B-\u200D\uFEFF\u00AD]/g, "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/\t/g, "  ");
}

/** Fallback sanitizer ONLY if TTF embedding fails and StandardFonts are used. */
function winAnsiFallback(text: string): string {
  return cleanUnicode(text)
    .replaceAll("→", "->")
    .replaceAll("←", "<-")
    .replaceAll("—", "-")
    .replaceAll("–", "-")
    .replaceAll("„", '"')
    .replaceAll("“", '"')
    .replaceAll("”", '"')
    .replaceAll("‚", "'")
    .replaceAll("‘", "'")
    .replaceAll("’", "'")
    .replaceAll("…", "...")
    .replaceAll("•", "-")
    .replaceAll("·", "|")
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, " ");
}

let cachedFontBytes: { regular: Buffer; bold: Buffer } | null | undefined;

async function loadUnicodeFontBytes(): Promise<{
  regular: Buffer;
  bold: Buffer;
} | null> {
  if (cachedFontBytes !== undefined) return cachedFontBytes;
  try {
    const base = path.join(
      process.cwd(),
      "node_modules",
      "dejavu-fonts-ttf",
      "ttf",
    );
    const [regular, bold] = await Promise.all([
      readFile(path.join(base, "DejaVuSans.ttf")),
      readFile(path.join(base, "DejaVuSans-Bold.ttf")),
    ]);
    cachedFontBytes = { regular, bold };
    return cachedFontBytes;
  } catch {
    cachedFontBytes = null;
    return null;
  }
}

async function embedFonts(doc: PDFDocument): Promise<{
  font: PDFFont;
  bold: PDFFont;
  unicode: boolean;
}> {
  const bytes = await loadUnicodeFontBytes();
  if (bytes) {
    doc.registerFontkit(fontkit);
    const [font, bold] = await Promise.all([
      doc.embedFont(bytes.regular, { subset: true }),
      doc.embedFont(bytes.bold, { subset: true }),
    ]);
    return { font, bold, unicode: true };
  }
  const [font, bold] = await Promise.all([
    doc.embedFont(StandardFonts.Helvetica),
    doc.embedFont(StandardFonts.HelveticaBold),
  ]);
  return { font, bold, unicode: false };
}

function sanitize(text: string, unicode: boolean): string {
  return unicode ? cleanUnicode(text) : winAnsiFallback(text);
}

/** Metric-accurate line wrapper preserving paragraphs (\n\n / \n) and breaking long German words. */
function wrapTextByWidth(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number,
): string[] {
  const out: string[] = [];
  const paragraphs = text.split("\n");

  for (let p = 0; p < paragraphs.length; p++) {
    const para = paragraphs[p]!.trim();
    if (!para) {
      if (out.length && out[out.length - 1] !== "") out.push("");
      continue;
    }
    const words = para.split(/\s+/).filter(Boolean);
    let cur = "";

    for (const word of words) {
      const trial = cur ? `${cur} ${word}` : word;
      if (font.widthOfTextAtSize(trial, fontSize) <= maxWidth) {
        cur = trial;
        continue;
      }
      if (cur) {
        out.push(cur);
        cur = "";
      }
      // Break single overlong compound word
      if (font.widthOfTextAtSize(word, fontSize) <= maxWidth) {
        cur = word;
      } else {
        let chunk = "";
        for (const ch of word) {
          const next = chunk + ch;
          if (font.widthOfTextAtSize(next, fontSize) > maxWidth && chunk) {
            out.push(chunk);
            chunk = ch;
          } else {
            chunk = next;
          }
        }
        cur = chunk;
      }
    }
    if (cur) out.push(cur);
  }
  return out;
}

type SizeMetrics = {
  sizeId: PrintSizeId;
  pad: number;
  titleSize: number;
  subtitleSize: number;
  bodySize: number;
  bodyLeading: number;
  captionSize: number;
  qrSize: number;
  bandH: number;
};

function metricsFor(sizeId: PrintSizeId): SizeMetrics {
  if (sizeId === "business_card") {
    return {
      sizeId,
      pad: 11,
      titleSize: 10.5,
      subtitleSize: 7.2,
      bodySize: 7.2,
      bodyLeading: 9.8,
      captionSize: 6.2,
      qrSize: 68, // ~24 mm — reliably scannable on 85x55 mm card
      bandH: 24,
    };
  }
  if (sizeId === "a5") {
    return {
      sizeId,
      pad: 26,
      titleSize: 21,
      subtitleSize: 11,
      bodySize: 11,
      bodyLeading: 16,
      captionSize: 8.5,
      qrSize: 128, // ~45 mm — generous A5 scale
      bandH: 52,
    };
  }
  // a6
  return {
    sizeId: "a6",
    pad: 18,
    titleSize: 15,
    subtitleSize: 8.8,
    bodySize: 9.2,
    bodyLeading: 13.2,
    captionSize: 7.2,
    qrSize: 94, // ~33 mm
    bandH: 38,
  };
}

type PaintCtx = {
  page: PDFPage;
  ox: number;
  oy: number;
  w: number;
  h: number;
  bleed: number;
  font: PDFFont;
  bold: PDFFont;
  title: string;
  degree?: string;
  subtitle: string;
  body: string;
  quote?: string;
  bio?: string;
  facts?: string[];
  contact?: string;
  skills?: string[];
  qrImg?: PDFImage;
  photo?: EmbeddedPhoto;
  copyCode?: string;
  m: SizeMetrics;
  truncatedFlag?: { value: boolean };
};

type EmbeddedPhoto = { img: PDFImage; variant: PhotoVariant };

export type KurzinfoPdfExtras = {
  degree?: string;
  quote?: string;
  bio?: string;
  facts?: string[];
  contact?: string;
  skills?: string[];
  /** Raw profile photo bytes; omitted = card without photo */
  photo?: Uint8Array;
};

async function embedPhoto(
  doc: PDFDocument,
  src: Uint8Array | undefined,
  templateId: KurzinfoTemplateId,
  sizeId: PrintSizeId,
): Promise<EmbeddedPhoto | undefined> {
  if (!src) return undefined;
  const variant = photoVariantFor(templateId, sizeId);
  const prepared = await preparePrintPhoto(src, variant);
  if (!prepared) return undefined;
  const img =
    prepared.format === "png"
      ? await doc.embedPng(prepared.bytes)
      : await doc.embedJpg(prepared.bytes);
  return { img, variant };
}

/** Rectangle (page coords) that text lines must flow around. */
type AvoidBox = { x0: number; x1: number; top: number; bottom: number };

function lineSlot(
  x: number,
  maxWidth: number,
  y: number,
  size: number,
  avoid?: AvoidBox,
): { x: number; width: number } {
  if (!avoid) return { x, width: maxWidth };
  const overlaps = y - size * 0.3 < avoid.top && y + size > avoid.bottom;
  if (!overlaps) return { x, width: maxWidth };
  const gap = Math.max(7, size * 0.9);
  if (avoid.x0 > x + maxWidth / 2) {
    return { x, width: Math.min(maxWidth, avoid.x0 - gap - x) };
  }
  const nx = Math.max(x, avoid.x1 + gap);
  return { x: nx, width: maxWidth - (nx - x) };
}

/** Greedy per-line wrapper: line width may change per line to flow around `avoid`. */
function drawWrappedBlock(
  page: PDFPage,
  text: string,
  opts: {
    x: number;
    topY: number;
    minY: number;
    maxWidth: number;
    size: number;
    leading: number;
    font: PDFFont;
    color: RGB;
    maxLines?: number;
    avoid?: AvoidBox;
    truncatedFlag?: { value: boolean };
  },
): number {
  const limit = opts.maxLines ?? 60;
  const widthOf = (s: string) => opts.font.widthOfTextAtSize(s, opts.size);
  let y = opts.topY;
  let drawn = 0;
  const paras = text.split("\n");

  for (let p = 0; p < paras.length; p++) {
    const para = paras[p]!.trim();
    if (!para) {
      if (drawn > 0) y -= opts.leading * 0.55;
      continue;
    }
    const words = para.split(/\s+/).filter(Boolean);
    let i = 0;
    let carry = "";

    while (i < words.length || carry) {
      if (drawn >= limit || y - opts.size * 0.25 < opts.minY) {
        if (opts.truncatedFlag) opts.truncatedFlag.value = true;
        return y;
      }
      const slot = lineSlot(opts.x, opts.maxWidth, y, opts.size, opts.avoid);
      let line = "";
      for (;;) {
        const word = carry || words[i];
        if (word === undefined) break;
        const trial = line ? `${line} ${word}` : word;
        if (widthOf(trial) <= slot.width) {
          line = trial;
          if (carry) carry = "";
          else i++;
          continue;
        }
        if (line) break;
        // Break single overlong compound word
        let chunk = "";
        for (const ch of word) {
          if (widthOf(chunk + ch) > slot.width && chunk) break;
          chunk += ch;
        }
        line = chunk;
        if (!carry) i++;
        carry = word.slice(chunk.length);
        break;
      }
      const hasMoreInPara = Boolean(carry) || i < words.length;
      const hasMoreParas = paras.slice(p + 1).some((x) => x.trim());
      const nextY = y - opts.leading;
      const hitsLineCap = drawn + 1 >= limit;
      const hitsFloor = nextY - opts.size * 0.25 < opts.minY;
      if ((hitsLineCap || hitsFloor) && (hasMoreInPara || hasMoreParas)) {
        let withEllipsis = line;
        while (
          withEllipsis.length > 0 &&
          widthOf(`${withEllipsis}…`) > slot.width
        ) {
          withEllipsis = withEllipsis.slice(0, -1);
        }
        line = `${withEllipsis}…`;
        if (opts.truncatedFlag) opts.truncatedFlag.value = true;
        page.drawText(line, {
          x: slot.x,
          y,
          size: opts.size,
          font: opts.font,
          color: opts.color,
        });
        return nextY;
      }
      page.drawText(line, {
        x: slot.x,
        y,
        size: opts.size,
        font: opts.font,
        color: opts.color,
      });
      y -= opts.leading;
      drawn++;
    }
  }
  return y;
}

function drawQrWithOptionalPlate(
  c: PaintCtx,
  x: number,
  y: number,
  size: number,
  whitePlate: boolean,
) {
  if (!c.qrImg) return;
  if (whitePlate) {
    const p = c.m.sizeId === "business_card" ? 3 : 5;
    c.page.drawRectangle({
      x: x - p,
      y: y - p,
      width: size + p * 2,
      height: size + p * 2,
      color: rgb(1, 1, 1),
    });
  }
  c.page.drawImage(c.qrImg, { x, y, width: size, height: size });
}

function drawCopyCode(
  c: PaintCtx,
  x: number,
  y: number,
  color: RGB,
) {
  if (!c.copyCode) return;
  c.page.drawText(`Nr. ${c.copyCode}`, {
    x,
    y,
    size: c.m.captionSize,
    font: c.bold,
    color,
  });
}

function drawCropMarks(
  page: PDFPage,
  x: number,
  y: number,
  w: number,
  h: number,
  markLen = 8,
  offset = 3,
) {
  const col = rgb(0.45, 0.45, 0.48);
  const t = 0.4;
  // Bottom-left
  page.drawLine({ start: { x: x - offset - markLen, y }, end: { x: x - offset, y }, thickness: t, color: col });
  page.drawLine({ start: { x, y: y - offset - markLen }, end: { x, y: y - offset }, thickness: t, color: col });
  // Bottom-right
  page.drawLine({ start: { x: x + w + offset, y }, end: { x: x + w + offset + markLen, y }, thickness: t, color: col });
  page.drawLine({ start: { x: x + w, y: y - offset - markLen }, end: { x: x + w, y: y - offset }, thickness: t, color: col });
  // Top-left
  page.drawLine({ start: { x: x - offset - markLen, y: y + h }, end: { x: x - offset, y: y + h }, thickness: t, color: col });
  page.drawLine({ start: { x, y: y + h + offset }, end: { x, y: y + h + offset + markLen }, thickness: t, color: col });
  // Top-right
  page.drawLine({ start: { x: x + w + offset, y: y + h }, end: { x: x + w + offset + markLen, y: y + h }, thickness: t, color: col });
  page.drawLine({ start: { x: x + w, y: y + h + offset }, end: { x: x + w, y: y + h + offset + markLen }, thickness: t, color: col });
}

type ThemePalette = {
  dark: boolean;
  bg?: RGB;
  headerBg?: RGB;
  accent?: RGB;
  titleColor: RGB;
  headerTitleColor?: RGB;
  subtitleColor: RGB;
  bodyColor: RGB;
  mutedColor: RGB;
  frame?:
    | "double"
    | "single"
    | "blocks"
    | "studio"
    | "left_bar"
    | "accent_rule"
    | "soft_grid"
    | "horizon";
};

function paletteFor(templateId: KurzinfoTemplateId): ThemePalette {
  const inkC = rgb(0.09, 0.125, 0.17);
  const lime = rgb(0.847, 0.953, 0.416);
  const orange = rgb(1, 0.475, 0.35);
  const navy = rgb(0.12, 0.23, 0.37);
  const blue = rgb(0.18, 0.44, 0.93);
  const sand = rgb(0.92, 0.91, 0.88);
  const paper = rgb(0.97, 0.96, 0.94);

  switch (templateId) {
    case "bw_minimal":
      return {
        dark: false,
        bg: rgb(1, 1, 1),
        titleColor: inkC,
        subtitleColor: rgb(0.28, 0.3, 0.34),
        bodyColor: rgb(0.22, 0.24, 0.28),
        mutedColor: rgb(0.4, 0.42, 0.45),
      };
    case "bw_frame":
      return {
        dark: false,
        bg: rgb(1, 1, 1),
        titleColor: inkC,
        subtitleColor: rgb(0.28, 0.3, 0.34),
        bodyColor: rgb(0.22, 0.24, 0.28),
        mutedColor: rgb(0.4, 0.42, 0.45),
        frame: "double",
      };
    case "bw_rule":
      return {
        dark: false,
        bg: rgb(1, 1, 1),
        accent: inkC,
        titleColor: inkC,
        subtitleColor: rgb(0.3, 0.32, 0.36),
        bodyColor: rgb(0.24, 0.26, 0.3),
        mutedColor: rgb(0.42, 0.44, 0.47),
        frame: "left_bar",
      };
    case "bw_type":
      return {
        dark: false,
        bg: rgb(1, 1, 1),
        accent: inkC,
        titleColor: inkC,
        subtitleColor: rgb(0.25, 0.27, 0.3),
        bodyColor: rgb(0.22, 0.24, 0.28),
        mutedColor: rgb(0.4, 0.42, 0.45),
        frame: "accent_rule",
      };
    case "bw_blocks":
      return {
        dark: false,
        bg: rgb(1, 1, 1),
        titleColor: inkC,
        subtitleColor: rgb(0.28, 0.3, 0.34),
        bodyColor: rgb(0.22, 0.24, 0.28),
        mutedColor: rgb(0.38, 0.4, 0.44),
        frame: "blocks",
      };
    case "bw_column":
      return {
        dark: false,
        bg: rgb(1, 1, 1),
        accent: rgb(0.72, 0.74, 0.76),
        titleColor: inkC,
        subtitleColor: rgb(0.28, 0.3, 0.34),
        bodyColor: rgb(0.22, 0.24, 0.28),
        mutedColor: rgb(0.4, 0.42, 0.45),
        frame: "left_bar",
      };
    case "bw_horizon":
      return {
        dark: false,
        bg: rgb(1, 1, 1),
        accent: rgb(0.55, 0.57, 0.6),
        titleColor: inkC,
        subtitleColor: rgb(0.28, 0.3, 0.34),
        bodyColor: rgb(0.22, 0.24, 0.28),
        mutedColor: rgb(0.4, 0.42, 0.45),
        frame: "horizon",
      };
    case "bw_grid":
      return {
        dark: false,
        bg: rgb(1, 1, 1),
        accent: rgb(0.62, 0.64, 0.67),
        titleColor: inkC,
        subtitleColor: rgb(0.28, 0.3, 0.34),
        bodyColor: rgb(0.22, 0.24, 0.28),
        mutedColor: rgb(0.4, 0.42, 0.45),
        frame: "soft_grid",
      };
    case "bw_ink":
      return {
        dark: false,
        bg: rgb(1, 1, 1),
        accent: inkC,
        titleColor: inkC,
        subtitleColor: rgb(0.25, 0.27, 0.3),
        bodyColor: rgb(0.22, 0.24, 0.28),
        mutedColor: rgb(0.4, 0.42, 0.45),
        frame: "accent_rule",
      };
    case "bw_folio":
      return {
        dark: false,
        bg: rgb(1, 1, 1),
        headerBg: rgb(0.9, 0.91, 0.92),
        accent: rgb(0.55, 0.57, 0.6),
        titleColor: inkC,
        headerTitleColor: inkC,
        subtitleColor: rgb(0.28, 0.3, 0.34),
        bodyColor: rgb(0.22, 0.24, 0.28),
        mutedColor: rgb(0.4, 0.42, 0.45),
      };
    case "color_editorial":
      return {
        dark: false,
        bg: paper,
        headerBg: inkC,
        accent: lime,
        titleColor: inkC,
        headerTitleColor: rgb(0.95, 0.94, 0.91),
        subtitleColor: rgb(0.25, 0.3, 0.35),
        bodyColor: rgb(0.24, 0.28, 0.32),
        mutedColor: rgb(0.38, 0.42, 0.46),
      };
    case "color_signal":
      return {
        dark: true,
        bg: inkC,
        headerBg: lime,
        accent: lime,
        titleColor: rgb(0.95, 0.96, 0.97),
        headerTitleColor: inkC,
        subtitleColor: lime,
        bodyColor: rgb(0.86, 0.89, 0.92),
        mutedColor: rgb(0.7, 0.76, 0.82),
      };
    case "color_stage":
      return {
        dark: true,
        bg: rgb(0.08, 0.06, 0.07),
        accent: orange,
        titleColor: rgb(0.96, 0.94, 0.91),
        subtitleColor: orange,
        bodyColor: rgb(0.84, 0.8, 0.78),
        mutedColor: rgb(0.72, 0.66, 0.69),
        frame: "left_bar",
      };
    case "color_nord":
      return {
        dark: false,
        bg: rgb(0.96, 0.97, 0.98),
        accent: blue,
        titleColor: navy,
        subtitleColor: rgb(0.22, 0.33, 0.45),
        bodyColor: rgb(0.26, 0.33, 0.4),
        mutedColor: rgb(0.38, 0.45, 0.52),
        frame: "single",
      };
    case "color_studio":
      return {
        dark: false,
        bg: sand,
        accent: lime,
        titleColor: inkC,
        subtitleColor: rgb(0.28, 0.33, 0.38),
        bodyColor: rgb(0.26, 0.3, 0.35),
        mutedColor: rgb(0.4, 0.44, 0.48),
        frame: "studio",
      };
    case "color_coral": {
      const coral = rgb(0.93, 0.45, 0.38);
      return {
        dark: false,
        bg: paper,
        headerBg: coral,
        accent: coral,
        titleColor: inkC,
        headerTitleColor: rgb(0.99, 0.97, 0.95),
        subtitleColor: rgb(0.35, 0.28, 0.26),
        bodyColor: rgb(0.28, 0.26, 0.25),
        mutedColor: rgb(0.48, 0.42, 0.4),
      };
    }
    case "color_moss": {
      const moss = rgb(0.35, 0.48, 0.36);
      return {
        dark: false,
        bg: rgb(0.97, 0.98, 0.95),
        accent: moss,
        titleColor: rgb(0.16, 0.24, 0.18),
        subtitleColor: rgb(0.28, 0.38, 0.3),
        bodyColor: rgb(0.24, 0.3, 0.26),
        mutedColor: rgb(0.42, 0.48, 0.42),
        frame: "left_bar",
      };
    }
    case "color_slate": {
      const slate = rgb(0.32, 0.4, 0.48);
      return {
        dark: false,
        bg: rgb(0.97, 0.98, 0.99),
        accent: slate,
        titleColor: navy,
        subtitleColor: rgb(0.28, 0.36, 0.44),
        bodyColor: rgb(0.26, 0.32, 0.38),
        mutedColor: rgb(0.42, 0.48, 0.54),
        frame: "soft_grid",
      };
    }
    case "color_sunset": {
      const peach = rgb(0.96, 0.58, 0.4);
      return {
        dark: false,
        bg: rgb(0.99, 0.97, 0.94),
        accent: peach,
        titleColor: rgb(0.28, 0.18, 0.14),
        subtitleColor: peach,
        bodyColor: rgb(0.32, 0.26, 0.22),
        mutedColor: rgb(0.5, 0.42, 0.38),
        frame: "left_bar",
      };
    }
    case "color_paper":
      return {
        dark: false,
        bg: sand,
        accent: lime,
        titleColor: inkC,
        subtitleColor: rgb(0.28, 0.33, 0.38),
        bodyColor: rgb(0.26, 0.3, 0.35),
        mutedColor: rgb(0.4, 0.44, 0.48),
        frame: "accent_rule",
      };
  }
}

type PhotoLayout = {
  avoid?: AvoidBox;
  textTopY?: number;
  headerTitleX?: number;
  headerTitleMaxX?: number;
  draw: () => void;
};

type Inner = { L: number; R: number; B: number; T: number };
type CardQr = { x: number; y: number; size: number };

/**
 * Each template frames the photo its own way. Visitenkarte: photo sits in the
 * free column above the QR code so the text column keeps its width.
 * A6/A5: photo in the header row, text flows around it.
 */
function layoutPhoto(
  c: PaintCtx,
  templateId: KurzinfoTemplateId,
  pal: ThemePalette,
  inner: Inner,
  contentTopY: number,
  cardQr: CardQr | null,
): PhotoLayout | null {
  const photo = c.photo;
  if (!photo) return null;
  const { page, ox, oy, w, h, bleed, m } = c;
  const img = photo.img;
  const isCard = cardQr !== null;
  const ps = m.sizeId === "a5" ? 104 : 72;
  const bandBottom = oy + h - m.bandH;
  const slotBottom = cardQr ? cardQr.y + cardQr.size + (pal.dark ? 9 : 7) : 0;

  if (templateId === "color_stage" || templateId === "color_sunset") {
    const top = oy + h + bleed;
    const right = ox + w + bleed;
    let x: number;
    let wid: number;
    let hgt: number;
    if (cardQr) {
      hgt = top - slotBottom;
      wid = hgt * photo.variant.aspect;
      x = right - wid;
    } else {
      x = ox + 9;
      wid = right - x;
      hgt = wid / photo.variant.aspect;
    }
    const y = top - hgt;
    const edge = isCard ? 2.5 : 3.5;
    return {
      textTopY: isCard ? undefined : y - edge - m.pad * 0.9,
      draw: () => {
        page.drawImage(img, { x, y, width: wid, height: hgt });
        if (pal.accent) {
          page.drawRectangle({
            x,
            y: y - edge,
            width: right - x,
            height: edge,
            color: pal.accent,
          });
        }
      },
    };
  }

  if (
    templateId === "color_editorial" ||
    templateId === "color_signal" ||
    templateId === "color_coral" ||
    templateId === "bw_folio"
  ) {
    const top = oy + h - (isCard ? 5 : 6);
    const d = cardQr
      ? Math.min(cardQr.size - 8, top - slotBottom)
      : m.sizeId === "a5"
        ? 96
        : 64;
    const r = d / 2;
    const cy = Math.min(bandBottom, top - r);
    const onRight =
      templateId === "color_editorial" ||
      templateId === "color_coral" ||
      templateId === "bw_folio";
    const cx = cardQr
      ? cardQr.x + cardQr.size / 2
      : onRight
        ? inner.R - r
        : inner.L + r;
    const ringW = isCard ? 2 : 3;
    const ringColor =
      templateId === "color_signal"
        ? pal.bg
        : (pal.accent ?? rgb(0.85, 0.86, 0.87));
    const box: AvoidBox = {
      x0: cx - r - ringW,
      x1: cx + r + ringW,
      top: bandBottom,
      bottom: cy - r - ringW,
    };
    return {
      avoid: isCard ? undefined : box,
      headerTitleX: !isCard && !onRight ? box.x1 + 10 : undefined,
      headerTitleMaxX: isCard || onRight ? box.x0 - 8 : undefined,
      draw: () => {
        if (ringColor) {
          page.drawCircle({ x: cx, y: cy, size: r + ringW, color: ringColor });
        }
        page.drawImage(img, { x: cx - r, y: cy - r, width: d, height: d });
      },
    };
  }

  const slotTop = inner.T - 1;
  const slotH = slotTop - slotBottom;
  const slotW = cardQr ? cardQr.size - 6 : 0;
  const slotCx = cardQr ? cardQr.x + cardQr.size / 2 : 0;

  // Size of the photo itself (without decoration)
  let wid: number;
  let hgt: number;
  switch (templateId) {
    case "bw_frame":
    case "bw_rule":
    case "bw_grid":
    case "color_moss":
    case "color_slate":
      hgt = isCard
        ? Math.min(slotH - 4, slotW / 0.75)
        : templateId === "bw_rule" || templateId === "bw_grid"
          ? (ps * 0.95) / 0.75
          : ps * 1.2;
      wid = hgt * 0.75;
      break;
    case "bw_type":
    case "bw_ink":
      wid = hgt = isCard ? Math.min(slotW, slotH) : ps * 0.66;
      break;
    case "color_studio":
      wid = hgt = isCard
        ? Math.min(slotW / 1.14, (slotH - 4) / 1.3)
        : ps * 0.95;
      break;
    default:
      wid = hgt = isCard ? Math.min(slotW, slotH - 4) : ps;
  }

  const p = wid * 0.07;
  const tileW = wid + 2 * p;
  const tileH = hgt + p + 3.2 * p;
  const tilt = 3;
  const deco =
    templateId === "bw_frame" ? 3 : templateId === "color_nord" ? 4 : 0;
  const outerW = templateId === "color_studio" ? tileW : wid + deco * 2;
  const outerH = templateId === "color_studio" ? tileH : hgt + deco * 2;
  const onRight =
    templateId === "bw_blocks" ||
    templateId === "color_studio" ||
    templateId === "color_paper" ||
    templateId === "bw_horizon";

  // Outer box (incl. decoration), bottom-left origin
  let bx: number;
  let by: number;
  if (cardQr) {
    bx = slotCx - outerW / 2;
    by = slotTop - outerH;
  } else if (templateId === "bw_rule") {
    bx = ox + 9;
    by = oy + h + bleed - outerH;
  } else {
    bx = onRight ? inner.R - outerW - (templateId === "color_studio" ? 2 : 0) : inner.L;
    by = contentTopY - outerH;
  }
  const x = templateId === "color_studio" ? bx + p : bx + deco;
  const y = templateId === "color_studio" ? by + 3.2 * p : by + deco;

  const draw = () => {
    switch (templateId) {
      case "bw_frame":
        page.drawImage(img, { x, y, width: wid, height: hgt });
        page.drawRectangle({
          x: bx,
          y: by,
          width: outerW,
          height: outerH,
          borderColor: pal.titleColor,
          borderWidth: 0.8,
        });
        return;
      case "bw_blocks":
      case "bw_grid":
      case "color_moss":
      case "color_slate":
        page.drawImage(img, { x, y, width: wid, height: hgt });
        page.drawRectangle({
          x,
          y,
          width: wid,
          height: hgt,
          borderColor:
            templateId === "bw_blocks"
              ? pal.titleColor
              : (pal.accent ?? rgb(0.7, 0.72, 0.74)),
          borderWidth: templateId === "bw_blocks" ? 0.9 : 0.7,
        });
        return;
      case "color_paper": {
        if (pal.accent) {
          page.drawCircle({
            x: x + wid / 2,
            y: y + hgt / 2,
            size: wid / 2 + (isCard ? 2 : 3),
            color: pal.accent,
          });
        }
        page.drawImage(img, { x, y, width: wid, height: hgt });
        return;
      }
      case "color_nord": {
        page.drawRectangle({ x: bx, y: by, width: outerW, height: outerH, color: pal.titleColor });
        page.drawImage(img, { x, y, width: wid, height: hgt });
        const sq = isCard ? 7 : 10;
        if (pal.accent) {
          page.drawRectangle({
            x: bx - sq / 2,
            y: by + outerH - sq / 2,
            width: sq,
            height: sq,
            color: pal.accent,
          });
        }
        return;
      }
      case "color_studio": {
        const rad = (tilt * Math.PI) / 180;
        const rot = (dx: number, dy: number) => ({
          x: bx + dx * Math.cos(rad) - dy * Math.sin(rad),
          y: by + dx * Math.sin(rad) + dy * Math.cos(rad),
        });
        page.drawRectangle({
          x: bx + 1.6,
          y: by - 1.6,
          width: tileW,
          height: tileH,
          color: rgb(0.72, 0.7, 0.66),
          opacity: 0.45,
          rotate: degrees(tilt),
        });
        page.drawRectangle({
          x: bx,
          y: by,
          width: tileW,
          height: tileH,
          color: rgb(1, 1, 1),
          borderColor: rgb(0.8, 0.81, 0.82),
          borderWidth: 0.5,
          rotate: degrees(tilt),
        });
        const io = rot(p, 3.2 * p);
        page.drawImage(img, {
          x: io.x,
          y: io.y,
          width: wid,
          height: hgt,
          rotate: degrees(tilt),
        });
        return;
      }
      default:
        page.drawImage(img, { x, y, width: wid, height: hgt });
    }
  };

  if (cardQr) return { draw };

  if (templateId === "bw_type" || templateId === "bw_ink") {
    return { textTopY: by - (m.sizeId === "a5" ? 12 : 8), draw };
  }

  const slack = templateId === "color_studio" ? tileH * 0.06 + 2 : 0;
  return {
    avoid: {
      x0: bx - slack,
      x1: bx + outerW + slack,
      top: by + outerH + slack,
      bottom: by - slack - 2,
    },
    draw,
  };
}

function paintCard(c: PaintCtx, templateId: KurzinfoTemplateId) {
  const { page, ox, oy, w, h, bleed, font, bold, title, subtitle, m } = c;
  const pal = paletteFor(templateId);
  const isCard = m.sizeId === "business_card";

  // 1. Background (extends into bleed when single_pages with bleed > 0)
  if (pal.bg) {
    page.drawRectangle({
      x: ox - bleed,
      y: oy - bleed,
      width: w + bleed * 2,
      height: h + bleed * 2,
      color: pal.bg,
    });
  }

  // 2. Frame / Decorative Structural Elements
  let innerL = ox + m.pad;
  let innerR = ox + w - m.pad;
  let innerB = oy + m.pad;
  let innerT = oy + h - m.pad;

  if (pal.frame === "double") {
    const fm = isCard ? 6 : 11;
    page.drawRectangle({
      x: ox + fm,
      y: oy + fm,
      width: w - fm * 2,
      height: h - fm * 2,
      borderColor: pal.titleColor,
      borderWidth: 1.1,
    });
    page.drawRectangle({
      x: ox + fm + 3,
      y: oy + fm + 3,
      width: w - (fm + 3) * 2,
      height: h - (fm + 3) * 2,
      borderColor: rgb(0.55, 0.55, 0.58),
      borderWidth: 0.5,
    });
    innerL = ox + fm + 10;
    innerR = ox + w - fm - 10;
    innerB = oy + fm + 10;
    innerT = oy + h - fm - 10;
  } else if (pal.frame === "single") {
    const fm = isCard ? 7 : 12;
    page.drawRectangle({
      x: ox + fm,
      y: oy + fm,
      width: w - fm * 2,
      height: h - fm * 2,
      borderColor: pal.titleColor,
      borderWidth: 1,
    });
    if (pal.accent) {
      page.drawRectangle({
        x: ox + fm,
        y: oy + h - fm - 3,
        width: Math.min(90, w * 0.35),
        height: 3,
        color: pal.accent,
      });
    }
    innerL = ox + fm + 10;
    innerR = ox + w - fm - 10;
    innerB = oy + fm + 10;
    innerT = oy + h - fm - 12;
  } else if (pal.frame === "studio") {
    const fm = isCard ? 7 : 12;
    page.drawRectangle({
      x: ox + fm,
      y: oy + fm,
      width: w - fm * 2,
      height: h - fm * 2,
      color: rgb(1, 1, 1),
      borderColor: rgb(0.82, 0.84, 0.86),
      borderWidth: 0.7,
    });
    if (pal.accent) {
      const sq = isCard ? 8 : 11;
      page.drawRectangle({
        x: ox + fm,
        y: oy + h - fm - sq,
        width: sq,
        height: sq,
        color: pal.accent,
      });
    }
    innerL = ox + fm + 11;
    innerR = ox + w - fm - 11;
    innerB = oy + fm + 10;
    innerT = oy + h - fm - 12;
  } else if (pal.frame === "left_bar" && pal.accent) {
    const barW = isCard ? 5 : 9;
    page.drawRectangle({
      x: ox - bleed,
      y: oy - bleed,
      width: barW + bleed,
      height: h + bleed * 2,
      color: pal.accent,
    });
    innerL = ox + barW + m.pad;
  } else if (pal.frame === "horizon" && pal.accent) {
    // Fine rule is drawn after the title block; keep full pad margins.
  } else if (pal.frame === "soft_grid" && pal.accent) {
    const g = isCard ? 8 : 14;
    const line = rgb(0.88, 0.89, 0.9);
    // Soft interior guides — open edges, no outer mourning frame
    page.drawRectangle({
      x: ox + g,
      y: oy + h * 0.42,
      width: w - g * 2,
      height: 0.6,
      color: line,
    });
    page.drawRectangle({
      x: ox + w * 0.62,
      y: oy + g,
      width: 0.6,
      height: h - g * 2,
      color: line,
    });
    if (pal.accent) {
      page.drawRectangle({
        x: ox + g,
        y: oy + h - g - 2.5,
        width: Math.min(72, w * 0.28),
        height: 2.5,
        color: pal.accent,
      });
    }
  } else if (pal.frame === "blocks") {
    const fm = isCard ? 6 : 11;
    const gap = 6;
    const botH = isCard ? h * 0.46 : m.qrSize + 24;
    page.drawRectangle({
      x: ox + fm,
      y: oy + fm + botH + gap,
      width: w - fm * 2,
      height: h - fm * 2 - botH - gap,
      borderColor: pal.titleColor,
      borderWidth: 0.9,
    });
    page.drawRectangle({
      x: ox + fm,
      y: oy + fm,
      width: w - fm * 2,
      height: botH,
      borderColor: pal.titleColor,
      borderWidth: 0.9,
    });
    innerL = ox + fm + 9;
    innerR = ox + w - fm - 9;
    innerB = oy + fm + 8;
    innerT = oy + h - fm - 10;
  }

  const needsWhiteQrPlate = pal.dark;
  const cardQrS = pal.frame === "blocks" ? Math.min(m.qrSize - 10, 56) : m.qrSize;
  const cardQr: CardQr | null = isCard
    ? { x: innerR - cardQrS, y: innerB + (pal.dark ? 4 : 2), size: cardQrS }
    : null;
  const bandContentTop = oy + h - m.bandH - (isCard ? 12 : 18);
  const photoLayout = layoutPhoto(
    c,
    templateId,
    pal,
    { L: innerL, R: innerR, B: innerB, T: innerT },
    pal.headerBg ? bandContentTop : innerT,
    cardQr,
  );
  const avoid = photoLayout?.avoid;

  // 3. Optional Full-Width Header Band (Editorial / Signal)
  let contentTopY = innerT;
  if (pal.headerBg) {
    const bh = m.bandH;
    page.drawRectangle({
      x: ox - bleed,
      y: oy + h - bh,
      width: w + bleed * 2,
      height: bh + bleed,
      color: pal.headerBg,
    });
    if (pal.accent && templateId === "color_editorial") {
      page.drawRectangle({
        x: ox - bleed,
        y: oy + h - bh - 3.5,
        width: w + bleed * 2,
        height: 3.5,
        color: pal.accent,
      });
    }
    const headerX = photoLayout?.headerTitleX ?? innerL;
    const headerMaxW = (photoLayout?.headerTitleMaxX ?? innerR) - headerX;
    // Prefer full name: up to 2 lines on A6/A5, 1 on Visitenkarte; shrink type if needed
    const headerMaxLines = isCard ? 1 : 2;
    let headerSize = m.titleSize;
    let titleLines = wrapTextByWidth(title, bold, headerSize, headerMaxW);
    if (titleLines.length > headerMaxLines && headerSize > m.titleSize - 3) {
      headerSize = m.titleSize - 2;
      titleLines = wrapTextByWidth(title, bold, headerSize, headerMaxW);
    }
    titleLines = titleLines.slice(0, headerMaxLines);
    const blockH = titleLines.length * headerSize * 1.15;
    let ty = oy + h - bh / 2 + blockH / 2 - headerSize * 0.85;
    for (const line of titleLines) {
      page.drawText(line, {
        x: headerX,
        y: ty,
        size: headerSize,
        font: bold,
        color: pal.headerTitleColor ?? pal.titleColor,
      });
      ty -= headerSize * 1.15;
    }
    contentTopY = bandContentTop;
  }

  photoLayout?.draw();
  if (photoLayout?.textTopY !== undefined) contentTopY = photoLayout.textTopY;

  // 4. Layout Split: Business Card = 2-column (Text Left | QR Right), A6/A5 = Vertical (Text Top | Footer+QR Bottom)
  if (cardQr) {
    const { x: qrX, y: qrY, size: qrS } = cardQr;
    const textMaxW = Math.max(80, qrX - innerL - 10);
    const textMinY = c.contact
      ? innerB + m.captionSize * 3.6 + 2
      : innerB + m.captionSize * 2;

    let y = contentTopY;
    if (!pal.headerBg) {
      const bigType = templateId === "bw_type" || templateId === "bw_ink";
      const tSize = bigType ? m.titleSize + 2 : m.titleSize;
      const tText = bigType ? title.toUpperCase() : title;
      y = drawWrappedBlock(page, tText, {
        x: innerL,
        topY: y - tSize * 0.85,
        minY: innerB + 20,
        maxWidth: textMaxW,
        size: tSize,
        leading: tSize * 1.18,
        font: bold,
        color: pal.titleColor,
        maxLines: 2,
            truncatedFlag: c.truncatedFlag,
    });
      if (pal.frame === "accent_rule" && pal.accent) {
        page.drawRectangle({
          x: innerL,
          y: y + 4,
          width: Math.min(textMaxW, 64),
          height: 1.8,
          color: pal.accent,
        });
        y -= 6;
      } else if (pal.frame === "horizon" && pal.accent) {
        page.drawRectangle({
          x: innerL,
          y: y + 3,
          width: textMaxW,
          height: 0.9,
          color: pal.accent,
        });
        y -= 5;
      }
    }

    if (c.degree) {
      y = drawWrappedBlock(page, c.degree, {
        x: innerL,
        topY: y - 2,
        minY: textMinY,
        maxWidth: textMaxW,
        size: m.subtitleSize,
        leading: m.subtitleSize * 1.25,
        font: bold,
        color: pal.subtitleColor,
        maxLines: 2,
            truncatedFlag: c.truncatedFlag,
    });
      y -= 1;
    }

    if (subtitle) {
      y = drawWrappedBlock(page, subtitle, {
        x: innerL,
        topY: y - 2,
        minY: textMinY,
        maxWidth: textMaxW,
        size: m.subtitleSize - (c.degree ? 0.6 : 0),
        leading: m.subtitleSize * 1.25,
        font: c.degree ? font : bold,
        color: c.degree ? pal.mutedColor : pal.subtitleColor,
        maxLines: 2,
            truncatedFlag: c.truncatedFlag,
    });
      y -= 2;
    }

    // Visitenkarte: quote, mini-bio, then facts
    if (c.quote) {
      y = drawWrappedBlock(page, `„${c.quote}“`, {
        x: innerL,
        topY: y - 1,
        minY: textMinY,
        maxWidth: textMaxW,
        size: m.bodySize,
        leading: m.bodyLeading,
        font,
        color: pal.mutedColor,
        maxLines: 2,
            truncatedFlag: c.truncatedFlag,
    });
      y -= 2;
    }

    if (c.bio) {
      y = drawWrappedBlock(page, c.bio, {
        x: innerL,
        topY: y - 1,
        minY: textMinY,
        maxWidth: textMaxW,
        size: m.bodySize,
        leading: m.bodyLeading,
        font,
        color: pal.bodyColor,
        maxLines: 2,
            truncatedFlag: c.truncatedFlag,
    });
      y -= 2;
    }

    const cardFacts = (c.facts?.length ? c.facts : []).slice(0, 3);
    if (cardFacts.length) {
      for (const fact of cardFacts) {
        y = drawWrappedBlock(page, `• ${fact}`, {
          x: innerL,
          topY: y - 1,
          minY: textMinY,
          maxWidth: textMaxW,
          size: m.bodySize,
          leading: m.bodyLeading,
          font,
          color: pal.bodyColor,
          maxLines: 2,
              truncatedFlag: c.truncatedFlag,
    });
      }
    } else {
      drawWrappedBlock(page, c.body, {
        x: innerL,
        topY: y - 2,
        minY: textMinY,
        maxWidth: textMaxW,
        size: m.bodySize,
        leading: m.bodyLeading,
        font,
        color: pal.bodyColor,
        maxLines: 9,
            truncatedFlag: c.truncatedFlag,
    });
    }

    if (c.contact) {
      drawWrappedBlock(page, c.contact, {
        x: innerL,
        topY: innerB + m.captionSize * 2.4,
        minY: innerB,
        maxWidth: textMaxW,
        size: m.captionSize,
        leading: m.captionSize * 1.2,
        font,
        color: pal.mutedColor,
        maxLines: 2,
            truncatedFlag: c.truncatedFlag,
    });
    }

    drawQrWithOptionalPlate(c, qrX, qrY, qrS, needsWhiteQrPlate);
    drawCopyCode(c, innerL, innerB, pal.mutedColor);
    return;
  }

  // A6 & A5 Vertical Editorial Layout — guaranteed separation between text area and QR zone
  const qrS = m.qrSize;
  const qrZoneTop = innerB + qrS + (pal.dark ? 14 : 10);
  const fullW = innerR - innerL;

  // Priority head: Name → degree → Headline — never sacrificed for bio/facts
  const headMinY = qrZoneTop + 22;
  let y = contentTopY;
  if (!pal.headerBg) {
    const bigType = templateId === "bw_type" || templateId === "bw_ink";
    const tSize = bigType ? m.titleSize + 4 : m.titleSize;
    const tText = bigType ? title.toUpperCase() : title;
    y = drawWrappedBlock(page, tText, {
      x: innerL,
      topY: y - tSize * 0.85,
      minY: headMinY,
      maxWidth: fullW,
      avoid,
      size: tSize,
      leading: tSize * 1.18,
      font: bold,
      color: pal.titleColor,
      maxLines: 3,
          truncatedFlag: c.truncatedFlag,
    });
    if (pal.frame === "accent_rule" && pal.accent) {
      page.drawRectangle({
        x: innerL,
        y: y + 2,
        width: Math.min(fullW, 110),
        height: 2.2,
        color: pal.accent,
      });
      y -= 10;
    } else if (pal.frame === "horizon" && pal.accent) {
      page.drawRectangle({
        x: innerL,
        y: y + 2,
        width: fullW,
        height: 1,
        color: pal.accent,
      });
      y -= 8;
    } else {
      y -= 4;
    }
  }

  if (c.degree) {
    y = drawWrappedBlock(page, c.degree, {
      x: innerL,
      topY: y,
      minY: headMinY,
      maxWidth: fullW,
      avoid,
      size: m.subtitleSize + 0.4,
      leading: m.subtitleSize * 1.35,
      font: bold,
      color: pal.subtitleColor,
      maxLines: 2,
          truncatedFlag: c.truncatedFlag,
    });
    y -= 4;
  }

  if (subtitle) {
    y = drawWrappedBlock(page, subtitle, {
      x: innerL,
      topY: y,
      minY: headMinY,
      maxWidth: fullW,
      avoid,
      size: m.subtitleSize - (c.degree ? 0.4 : 0),
      leading: m.subtitleSize * 1.35,
      font: c.degree ? font : bold,
      color: c.degree ? pal.mutedColor : pal.subtitleColor,
      maxLines: 2,
          truncatedFlag: c.truncatedFlag,
    });
    y -= 6;
  }

  const bodyMinY = pal.frame === "blocks" ? qrZoneTop + 18 : qrZoneTop + 8;
  const hasStructured =
    Boolean(c.quote) || Boolean(c.bio) || Boolean(c.facts?.length);

  // Secondary content only fills remaining space above the QR zone
  const linesFit = (fromY: number, leading: number) =>
    Math.max(0, Math.floor((fromY - bodyMinY - 2) / Math.max(leading, 1)));

  if (hasStructured) {
    if (c.quote) {
      const qLead = m.bodyLeading;
      const qMax = Math.min(3, linesFit(y - 1, qLead));
      if (qMax > 0) {
        y = drawWrappedBlock(page, `„${c.quote}“`, {
          x: innerL,
          topY: y - 1,
          minY: bodyMinY,
          maxWidth: fullW,
          avoid,
          size: m.bodySize + 0.4,
          leading: qLead,
          font,
          color: pal.mutedColor,
          maxLines: qMax,
              truncatedFlag: c.truncatedFlag,
    });
        y -= 6;
      }
    }
    if (c.bio) {
      const factReserve =
        (c.facts?.length ? Math.min(c.facts.length, 3) : 0) * m.bodyLeading +
        (c.skills?.length ? m.captionSize * 1.35 : 0);
      const bioRoom = Math.max(0, y - 1 - bodyMinY - factReserve - 4);
      const bioMax = Math.min(
        m.sizeId === "a5" ? 8 : 5,
        Math.floor(bioRoom / m.bodyLeading),
      );
      if (bioMax > 0) {
        y = drawWrappedBlock(page, c.bio, {
          x: innerL,
          topY: y - 1,
          minY: bodyMinY,
          maxWidth: fullW,
          avoid,
          size: m.bodySize,
          leading: m.bodyLeading,
          font,
          color: pal.bodyColor,
          maxLines: bioMax,
              truncatedFlag: c.truncatedFlag,
    });
        y -= 6;
      }
    }
    if (c.facts?.length) {
      let drawnFacts = 0;
      for (const fact of c.facts.slice(0, 3)) {
        const fMax = Math.min(2, linesFit(y - 1, m.bodyLeading));
        if (fMax <= 0) break;
        y = drawWrappedBlock(page, `• ${fact}`, {
          x: innerL,
          topY: y - 1,
          minY: bodyMinY,
          maxWidth: fullW,
          avoid,
          size: m.bodySize,
          leading: m.bodyLeading,
          font,
          color: pal.bodyColor,
          maxLines: fMax,
              truncatedFlag: c.truncatedFlag,
    });
        drawnFacts += 1;
      }
      if (drawnFacts) y -= 4;
    }
    if (c.skills?.length) {
      const sLead = m.captionSize * 1.35;
      const sMax = Math.min(2, linesFit(y - 1, sLead));
      if (sMax > 0) {
        drawWrappedBlock(page, c.skills.join(" · "), {
          x: innerL,
          topY: y - 1,
          minY: bodyMinY,
          maxWidth: fullW,
          avoid,
          size: m.captionSize + 0.6,
          leading: sLead,
          font: bold,
          color: pal.subtitleColor,
          maxLines: sMax,
              truncatedFlag: c.truncatedFlag,
    });
      }
    }
  } else {
    const bodyMax = Math.min(28, linesFit(y - 2, m.bodyLeading));
    if (bodyMax > 0) {
      drawWrappedBlock(page, c.body, {
        x: innerL,
        topY: y - 2,
        minY: bodyMinY,
        maxWidth: fullW,
        avoid,
        size: m.bodySize,
        leading: m.bodyLeading,
        font,
        color: pal.bodyColor,
        maxLines: bodyMax,
            truncatedFlag: c.truncatedFlag,
    });
    }
  }

  // Bottom QR + CTA + Copy Code + contact
  const qrY = innerB + (pal.dark ? 5 : 2);
  if (pal.frame === "blocks") {
    const qrX = innerL + 2;
    drawQrWithOptionalPlate(c, qrX, qrY, qrS, needsWhiteQrPlate);
    const labelX = qrX + qrS + 14;
    page.drawText("Digitale Bewerbungsmappe", {
      x: labelX,
      y: qrY + qrS * 0.62,
      size: m.subtitleSize,
      font: bold,
      color: pal.titleColor,
    });
    page.drawText("QR-Code mit Kamera scannen", {
      x: labelX,
      y: qrY + qrS * 0.62 - m.subtitleSize * 1.5,
      size: m.captionSize,
      font,
      color: pal.mutedColor,
    });
    if (c.contact) {
      drawWrappedBlock(page, c.contact, {
        x: labelX,
        topY: qrY + qrS * 0.28,
        minY: qrY,
        maxWidth: Math.max(40, fullW - qrS - 18),
        size: m.captionSize,
        leading: m.captionSize * 1.2,
        font,
        color: pal.mutedColor,
        maxLines: 2,
            truncatedFlag: c.truncatedFlag,
    });
    }
    drawCopyCode(c, labelX, qrY + 4, pal.mutedColor);
  } else {
    const qrX = innerR - qrS - (pal.dark ? 4 : 0);
    drawQrWithOptionalPlate(c, qrX, qrY, qrS, needsWhiteQrPlate);
    page.drawText("Digitale Mappe scannen", {
      x: innerL,
      y: qrY + qrS * 0.72,
      size: m.captionSize + 0.5,
      font: bold,
      color: pal.dark ? pal.subtitleColor : pal.titleColor,
    });
    if (c.contact) {
      drawWrappedBlock(page, c.contact, {
        x: innerL,
        topY: qrY + qrS * 0.72 - m.captionSize * 1.6,
        minY: qrY + (c.copyCode ? m.captionSize * 2.2 : 4),
        maxWidth: Math.max(60, qrX - innerL - 8),
        size: m.captionSize,
        leading: m.captionSize * 1.2,
        font,
        color: pal.mutedColor,
        maxLines: 2,
            truncatedFlag: c.truncatedFlag,
    });
    }
    drawCopyCode(c, innerL, qrY + 2, pal.mutedColor);
  }
}

export type KurzinfoPdfResult = {
  bytes: Uint8Array;
  truncated: boolean;
};

export async function buildKurzinfoPdf(
  title: string,
  body: string,
  printSize: string,
  templateId: KurzinfoTemplateId = "color_editorial",
  qrPng?: Uint8Array,
  copyCode?: string,
  subtitle = "",
  extras: KurzinfoPdfExtras = {},
): Promise<KurzinfoPdfResult> {
  const { w, h, sizeId } = cardDimensions(printSize);
  const doc = await PDFDocument.create();
  const { font, bold, unicode } = await embedFonts(doc);
  const page = doc.addPage([w, h]);
  const qrImg = qrPng ? await doc.embedPng(qrPng) : undefined;
  const photo = await embedPhoto(doc, extras.photo, templateId, sizeId);
  const truncatedFlag = { value: false };

  paintCard(
    {
      page,
      ox: 0,
      oy: 0,
      w,
      h,
      bleed: 0,
      font,
      bold,
      title: sanitize(title, unicode),
      degree: extras.degree ? sanitize(extras.degree, unicode) : undefined,
      subtitle: sanitize(subtitle, unicode),
      body: sanitize(body, unicode),
      quote: extras.quote ? sanitize(extras.quote, unicode) : undefined,
      bio: extras.bio ? sanitize(extras.bio, unicode) : undefined,
      facts: extras.facts?.map((f) => sanitize(f, unicode)),
      contact: extras.contact ? sanitize(extras.contact, unicode) : undefined,
      skills: extras.skills?.map((s) => sanitize(s, unicode)),
      qrImg,
      photo,
      copyCode: copyCode ? sanitize(copyCode, unicode) : undefined,
      m: metricsFor(sizeId),
      truncatedFlag,
    },
    templateId,
  );
  return { bytes: await doc.save(), truncated: truncatedFlag.value };
}

export type SeriesCopyInput = {
  qrPng: Uint8Array;
  copyCode: string;
  copyIndex: number;
};

type ImpositionSpec = {
  sheetW: number;
  sheetH: number;
  cols: number;
  rows: number;
  gapX: number;
  gapY: number;
};

function impositionFor(sizeId: PrintSizeId): ImpositionSpec {
  if (sizeId === "business_card") {
    // 2 cols x 4 rows = 8 cards per A4 portrait sheet
    return { sheetW: A4_W, sheetH: A4_H, cols: 2, rows: 4, gapX: 16, gapY: 16 };
  }
  if (sizeId === "a5") {
    // 2 portrait A5 cards side-by-side on A4 landscape (297x210 mm = 2 x 148x210 mm)
    return { sheetW: A4_H, sheetH: A4_W, cols: 2, rows: 1, gapX: 0, gapY: 0 };
  }
  // a6: 2 cols x 2 rows = 4 cards per A4 portrait sheet (exact 210x297 mm)
  return { sheetW: A4_W, sheetH: A4_H, cols: 2, rows: 2, gapX: 0, gapY: 0 };
}

function addLedgerPages(
  doc: PDFDocument,
  font: PDFFont,
  bold: PDFFont,
  unicode: boolean,
  copies: SeriesCopyInput[],
  seriesTitle: string,
) {
  const cols = [
    { label: "Nr.", x: 40, w: 34 },
    { label: "Code", x: 78, w: 72 },
    { label: "Empfänger", x: 156, w: 152 },
    { label: "Datum", x: 316, w: 70 },
    { label: "Notiz", x: 394, w: 160 },
  ];

  const startNewPage = (pageIndex: number) => {
    const ledger = doc.addPage([A4_W, A4_H]);
    ledger.drawText(
      sanitize(
        pageIndex === 0
          ? "Verteil- und Notizblatt"
          : `Verteil- und Notizblatt (Seite ${pageIndex + 1})`,
        unicode,
      ),
      {
        x: 40,
        y: A4_H - 48,
        size: 17,
        font: bold,
        color: rgb(0.09, 0.12, 0.16),
      },
    );
    ledger.drawText(sanitize(seriesTitle, unicode), {
      x: 40,
      y: A4_H - 68,
      size: 10.5,
      font,
      color: rgb(0.32, 0.36, 0.4),
    });
    if (pageIndex === 0) {
      ledger.drawText(
        sanitize(
          "Hier notieren, an wen welcher Code ging. Später bequem in der QR-Verwaltung ergänzen.",
          unicode,
        ),
        {
          x: 40,
          y: A4_H - 86,
          size: 8.8,
          font,
          color: rgb(0.42, 0.46, 0.5),
        },
      );
    }

    const headerY = pageIndex === 0 ? A4_H - 114 : A4_H - 96;
    ledger.drawRectangle({
      x: 36,
      y: headerY - 6,
      width: A4_W - 72,
      height: 20,
      color: rgb(0.92, 0.93, 0.95),
    });
    for (const col of cols) {
      ledger.drawText(sanitize(col.label, unicode), {
        x: col.x,
        y: headerY,
        size: 9,
        font: bold,
        color: rgb(0.14, 0.17, 0.2),
      });
    }
    return { ledger, y: headerY - 24 };
  };

  let pageIndex = 0;
  let { ledger, y } = startNewPage(pageIndex);

  for (const copy of copies) {
    if (y < 52) {
      pageIndex++;
      ({ ledger, y } = startNewPage(pageIndex));
    }
    ledger.drawLine({
      start: { x: 36, y: y + 13 },
      end: { x: A4_W - 36, y: y + 13 },
      thickness: 0.4,
      color: rgb(0.82, 0.84, 0.86),
    });
    ledger.drawText(String(copy.copyIndex).padStart(2, "0"), {
      x: cols[0]!.x,
      y,
      size: 9,
      font,
      color: rgb(0.2, 0.22, 0.26),
    });
    ledger.drawText(sanitize(copy.copyCode, unicode), {
      x: cols[1]!.x,
      y,
      size: 9,
      font: bold,
      color: rgb(0.14, 0.17, 0.2),
    });
    for (const col of cols.slice(2)) {
      ledger.drawLine({
        start: { x: col.x, y: y - 2 },
        end: { x: col.x + col.w - 6, y: y - 2 },
        thickness: 0.5,
        color: rgb(0.75, 0.77, 0.8),
      });
    }
    y -= 26;
  }
}

export async function buildKurzinfoSeriesPdf(
  title: string,
  body: string,
  printSize: string,
  templateId: KurzinfoTemplateId,
  copies: SeriesCopyInput[],
  seriesTitle: string,
  opts: {
    subtitle?: string;
    printLayout?: PrintLayoutId;
    degree?: string;
    quote?: string;
    bio?: string;
    facts?: string[];
    contact?: string;
    skills?: string[];
    photo?: Uint8Array;
  } = {},
): Promise<KurzinfoPdfResult> {
  const { w, h, sizeId } = cardDimensions(printSize);
  const printLayout: PrintLayoutId =
    opts.printLayout === "single_pages" ? "single_pages" : "a4_sheet";
  const doc = await PDFDocument.create();
  const { font, bold, unicode } = await embedFonts(doc);
  const photo = await embedPhoto(doc, opts.photo, templateId, sizeId);
  const m = metricsFor(sizeId);
  const truncatedFlag = { value: false };
  const cleanTitle = sanitize(title, unicode);
  const cleanDegree = opts.degree ? sanitize(opts.degree, unicode) : undefined;
  const cleanSubtitle = sanitize(opts.subtitle ?? "", unicode);
  const cleanBody = sanitize(body, unicode);
  const cleanQuote = opts.quote ? sanitize(opts.quote, unicode) : undefined;
  const cleanBio = opts.bio ? sanitize(opts.bio, unicode) : undefined;
  const cleanFacts = opts.facts?.map((f) => sanitize(f, unicode));
  const cleanContact = opts.contact ? sanitize(opts.contact, unicode) : undefined;
  const cleanSkills = opts.skills?.map((s) => sanitize(s, unicode));

  if (printLayout === "single_pages") {
    // Print-shop mode: individual pages with 3mm bleed & trim marks
    for (const copy of copies) {
      const page = doc.addPage([w + BLEED_PT * 2, h + BLEED_PT * 2]);
      page.setBleedBox(0, 0, w + BLEED_PT * 2, h + BLEED_PT * 2);
      page.setTrimBox(BLEED_PT, BLEED_PT, w, h);
      const qrImg = await doc.embedPng(copy.qrPng);
      paintCard(
        {
          page,
          ox: BLEED_PT,
          oy: BLEED_PT,
          w,
          h,
          bleed: BLEED_PT,
          font,
          bold,
          title: cleanTitle,
          degree: cleanDegree,
          subtitle: cleanSubtitle,
          body: cleanBody,
          quote: cleanQuote,
          bio: cleanBio,
          facts: cleanFacts,
          contact: cleanContact,
          skills: cleanSkills,
          qrImg,
          photo,
          copyCode: sanitize(copy.copyCode, unicode),
          m,
          truncatedFlag,
        },
        templateId,
      );
      drawCropMarks(page, BLEED_PT, BLEED_PT, w, h, 6, 1.5);
    }
  } else {
    // A4 imposition sheet mode (8x Visitenkarte / 4x A6 / 2x A5 per A4 sheet)
    const imp = impositionFor(sizeId);
    const perSheet = imp.cols * imp.rows;
    const gridW = imp.cols * w + (imp.cols - 1) * imp.gapX;
    const gridH = imp.rows * h + (imp.rows - 1) * imp.gapY;
    const startX = (imp.sheetW - gridW) / 2;
    const startY = (imp.sheetH - gridH) / 2;

    for (let i = 0; i < copies.length; i += perSheet) {
      const chunk = copies.slice(i, i + perSheet);
      const sheet = doc.addPage([imp.sheetW, imp.sheetH]);

      for (let slot = 0; slot < chunk.length; slot++) {
        const copy = chunk[slot]!;
        const col = slot % imp.cols;
        const row = Math.floor(slot / imp.cols);
        const ox = startX + col * (w + imp.gapX);
        // Top-to-bottom row ordering on sheet
        const oy = startY + (imp.rows - 1 - row) * (h + imp.gapY);
        const qrImg = await doc.embedPng(copy.qrPng);

        paintCard(
          {
            page: sheet,
            ox,
            oy,
            w,
            h,
            bleed: 0,
            font,
            bold,
            title: cleanTitle,
            degree: cleanDegree,
            subtitle: cleanSubtitle,
            body: cleanBody,
            quote: cleanQuote,
            bio: cleanBio,
            facts: cleanFacts,
            contact: cleanContact,
            skills: cleanSkills,
            qrImg,
            photo,
            copyCode: sanitize(copy.copyCode, unicode),
            m,
          truncatedFlag,
          },
          templateId,
        );

        // Subtle cut guide border or corner crop marks
        if (imp.gapX > 0 || imp.gapY > 0) {
          drawCropMarks(sheet, ox, oy, w, h, 8, 2);
        } else {
          // Edge-to-edge A6 (4-up) or A5 (2-up): clean dashed/hairline trim guides
          sheet.drawRectangle({
            x: ox,
            y: oy,
            width: w,
            height: h,
            borderColor: rgb(0.75, 0.77, 0.8),
            borderWidth: 0.35,
          });
        }
      }
    }
  }

  // Always include paginated A4 Verteil- und Notizblatt (never drops copy #25!)
  addLedgerPages(doc, font, bold, unicode, copies, seriesTitle);

  return { bytes: await doc.save(), truncated: truncatedFlag.value };
}
