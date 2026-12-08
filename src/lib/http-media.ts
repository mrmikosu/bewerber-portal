import path from "path";

export function mimeFromExt(filePath: string, fallback = "application/octet-stream"): string {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  if (ext === ".gif") return "image/gif";
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".pdf") return "application/pdf";
  if (ext === ".svg") return "image/svg+xml; charset=utf-8";
  if (ext === ".mp4") return "video/mp4";
  if (ext === ".webm") return "video/webm";
  if (ext === ".mov") return "video/quicktime";
  return fallback;
}

/** RFC 5987 content-disposition with ASCII fallback + UTF-8 filename*. */
export function contentDisposition(
  disposition: "inline" | "attachment",
  baseName: string,
  ext = "",
): string {
  const safeBase =
    baseName.replace(/[^\w.\- äöüÄÖÜß]+/g, "_").trim() || "datei";
  const ascii = `${safeBase.replace(/[^\x20-\x7e]/g, "_")}${ext}`;
  const utf8 = encodeURIComponent(`${safeBase}${ext}`);
  return `${disposition}; filename="${ascii}"; filename*=UTF-8''${utf8}`;
}
