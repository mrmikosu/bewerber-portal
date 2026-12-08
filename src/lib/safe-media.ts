import { rm, unlink } from "fs/promises";
import path from "path";
import { fileTypeFromBuffer } from "file-type";

const ALLOWED_IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const IMAGE_EXT_FOR_MIME: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

const ALLOWED_VIDEO_MIMES = new Set([
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "video/ogg",
  "video/x-matroska",
]);

const VIDEO_EXT_FOR_MIME: Record<string, string> = {
  "video/mp4": ".mp4",
  "video/webm": ".webm",
  "video/quicktime": ".mov",
  "video/ogg": ".ogv",
  "video/x-matroska": ".mkv",
};

export async function detectSafeRasterImage(
  buf: Buffer,
): Promise<{ mime: string; ext: string } | null> {
  const ft = await fileTypeFromBuffer(buf);
  if (!ft || !ALLOWED_IMAGE_MIMES.has(ft.mime)) return null;
  return { mime: ft.mime, ext: IMAGE_EXT_FOR_MIME[ft.mime] ?? `.${ft.ext}` };
}

export async function detectSafeVideo(
  buf: Buffer,
  fallbackMime?: string,
): Promise<{ mime: string; ext: string } | null> {
  const ft = await fileTypeFromBuffer(buf);
  if (ft && ALLOWED_VIDEO_MIMES.has(ft.mime)) {
    return { mime: ft.mime, ext: VIDEO_EXT_FOR_MIME[ft.mime] ?? `.${ft.ext}` };
  }
  // Some MP4/MOV/WebM containers can occasionally report ISO-BMFF/audio-video variants
  if (
    ft &&
    (ft.mime === "application/mp4" || ft.ext === "mp4" || ft.ext === "mov" || ft.ext === "webm")
  ) {
    const mime =
      fallbackMime && ALLOWED_VIDEO_MIMES.has(fallbackMime)
        ? fallbackMime
        : ft.ext === "webm"
          ? "video/webm"
          : ft.ext === "mov"
            ? "video/quicktime"
            : "video/mp4";
    return { mime, ext: VIDEO_EXT_FOR_MIME[mime] ?? `.${ft.ext}` };
  }
  return null;
}

export async function isSafePdfBuffer(buf: Buffer): Promise<boolean> {
  const ft = await fileTypeFromBuffer(buf);
  if (ft?.mime === "application/pdf") return true;
  // Allow leading whitespace/BOM before %PDF-
  const head = buf.subarray(0, 1024).toString("latin1");
  return head.includes("%PDF-");
}

function uploadsRoot(): string {
  return path.resolve(process.cwd(), "uploads");
}

/**
 * Resolve a path under uploads/ (relative or legacy absolute).
 * Rejects anything outside uploads/.
 */
export function resolveUploadsPath(
  candidatePath: string | null | undefined,
): string | null {
  if (!candidatePath || typeof candidatePath !== "string") return null;
  const trimmed = candidatePath.trim();
  if (!trimmed || trimmed.includes("\0")) return null;
  const root = uploadsRoot();
  const resolved = path.isAbsolute(trimmed)
    ? path.resolve(trimmed)
    : /^(?:\.\/)?uploads(?:\/|\\)/.test(trimmed)
      ? path.resolve(process.cwd(), trimmed)
      : path.resolve(root, trimmed);
  if (resolved !== root && !resolved.startsWith(root + path.sep)) {
    return null;
  }
  return resolved;
}

/** Store paths relative to uploads/ using posix separators. */
export function toUploadsRelative(absolutePath: string): string {
  const root = uploadsRoot();
  const resolved = path.resolve(absolutePath);
  if (resolved !== root && !resolved.startsWith(root + path.sep)) {
    throw new Error("Path outside uploads/");
  }
  return path.relative(root, resolved).split(path.sep).join("/");
}

/** Store paths relative to uploads/<profileId>/. */
export function toProfileRelative(profileId: string, absolutePath: string): string {
  const baseDir = path.resolve(process.cwd(), "uploads", profileId);
  const resolved = path.resolve(absolutePath);
  if (resolved !== baseDir && !resolved.startsWith(baseDir + path.sep)) {
    return toUploadsRelative(absolutePath);
  }
  return path.relative(baseDir, resolved).split(path.sep).join("/");
}

/**
 * Ensures a filesystem path strictly lives inside uploads/<profileId>/...
 * Prevents arbitrary local file read / path traversal.
 * Accepts relative (profile-local or uploads/…), and legacy absolute paths.
 */
export function resolveProfileOwnedPath(
  profileId: string,
  candidatePath: string | null | undefined,
): string | null {
  if (!candidatePath || typeof candidatePath !== "string") return null;
  const trimmed = candidatePath.trim();
  if (!trimmed || trimmed.includes("\0")) return null;
  const baseDir = path.resolve(process.cwd(), "uploads", profileId);
  const resolved = path.isAbsolute(trimmed)
    ? path.resolve(trimmed)
    : /^(?:\.\/)?uploads(?:\/|\\)/.test(trimmed)
      ? path.resolve(process.cwd(), trimmed)
      : path.resolve(baseDir, trimmed);
  if (resolved === baseDir || !resolved.startsWith(baseDir + path.sep)) {
    return null;
  }
  return resolved;
}

export { normalizeExternalUrl, safeHref } from "@/lib/url-safety";

export function parseSkillsInput(raw: unknown): string[] {
  let list: string[] = [];
  if (Array.isArray(raw)) {
    list = raw.map((x) => String(x ?? "").trim());
  } else if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          list = parsed.map((x) => String(x ?? "").trim());
        }
      } catch {
        list = trimmed.split(/[,\n;]+/).map((x) => x.trim());
      }
    } else if (trimmed) {
      list = trimmed.split(/[,\n;]+/).map((x) => x.trim());
    }
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of list) {
    if (!item) continue;
    const clean = item.slice(0, 48);
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= 30) break;
  }
  return out;
}

export async function safeUnlink(
  filePath: string | null | undefined,
  opts?: { profileId?: string },
): Promise<void> {
  if (!filePath) return;
  let target = filePath;
  if (!path.isAbsolute(filePath)) {
    target =
      (opts?.profileId
        ? resolveProfileOwnedPath(opts.profileId, filePath)
        : null) ??
      resolveUploadsPath(filePath) ??
      filePath;
  }
  try {
    await unlink(target);
  } catch {
    /* ignore missing files */
  }
}

export async function safeRmDir(dirPath: string | null | undefined): Promise<void> {
  if (!dirPath) return;
  try {
    await rm(dirPath, { recursive: true, force: true });
  } catch {
    /* ignore */
  }
}

export function detectDeviceType(userAgent: string | null): "mobile" | "tablet" | "desktop" | "unknown" {
  if (!userAgent) return "unknown";
  const ua = userAgent.toLowerCase();
  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(ua)) return "tablet";
  if (/mobi|iphone|ipod|android|blackberry|iemobile|opera mini/i.test(ua)) return "mobile";
  if (/mozilla|chrome|safari|firefox|edg|opera/i.test(ua)) return "desktop";
  return "unknown";
}

export function isPreviewBot(userAgent: string | null, purposeHeader: string | null): boolean {
  if (purposeHeader && /prefetch|preview/i.test(purposeHeader)) return true;
  if (!userAgent) return false;
  return /whatsapp|slackbot|facebookexternalhit|facebot|twitterbot|linkedinbot|telegrambot|discordbot|skypeuripreview|googlebot|bingbot|applebot|headlesschrome|curl\/|wget\/|python-requests/i.test(
    userAgent,
  );
}

function escHtml(s: string): string {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function publicStatusPageHtml(title: string, message: string, hint?: string): string {
  return `<!doctype html><html lang="de"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><meta name="robots" content="noindex,nofollow,noarchive"/><title>${escHtml(title)}</title><style>
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#0b0b0f;color:#f4f4f6;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;line-height:1.6}
@media(prefers-color-scheme:light){body{background:#fafaf7;color:#111114}.card{background:#fff;border-color:#deded5}.muted{color:#55555f}}
.card{max-width:480px;width:100%;padding:32px;border-radius:20px;background:#14141a;border:1px solid #2a2a35}
.eyebrow{font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#b6ff3b;margin:0 0 12px;font-weight:600}
@media(prefers-color-scheme:light){.eyebrow{color:#5b21b6}}
h1{margin:0 0 12px;font-size:24px;line-height:1.2}
p{margin:0;font-size:15px}
.muted{color:#a1a1ad;margin-top:12px;font-size:14px}
</style></head><body><main class="card"><p class="eyebrow">Bewerbungsmappe</p><h1>${escHtml(title)}</h1><p>${escHtml(message)}</p>${hint ? `<p class="muted">${escHtml(hint)}</p>` : ""}</main></body></html>`;
}

/** HTML 404/410 for Mappe subresources (photo/video/doc/ref/vcard). */
export function publicMediaGoneResponse(
  status: 404 | 410 = 404,
  kind: "missing" | "revoked" = "missing",
): Response {
  const title = kind === "revoked" ? "Link deaktiviert" : "Datei nicht verfügbar";
  const message =
    kind === "revoked"
      ? "Diese Bewerbungsmappe ist nicht mehr freigeschaltet."
      : "Die angeforderte Datei gehört nicht zu dieser veröffentlichten Mappe oder fehlt.";
  const hint =
    kind === "revoked"
      ? "Bitte nutzen Sie einen aktuellen Link oder QR-Code vom Bewerber."
      : "Bitte kehren Sie zur Bewerbungsmappe zurück oder fragen Sie nach einem aktuellen Link.";
  return new Response(publicStatusPageHtml(title, message, hint), {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "x-robots-tag": "noindex, nofollow, noarchive",
    },
  });
}
