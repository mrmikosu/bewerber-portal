import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import { prisma } from "@/lib/db";
import { hashToken } from "@/lib/crypto";
import { publicStatusPageHtml, resolveUploadsPath } from "@/lib/safe-media";

type Ctx = { params: Promise<{ token: string }> };

function statusHtml(title: string, message: string, status: number, hint?: string) {
  return new NextResponse(publicStatusPageHtml(title, message, hint), {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "x-robots-tag": "noindex, nofollow, noarchive",
      "referrer-policy": "no-referrer",
    },
  });
}

export async function GET(_req: Request, ctx: Ctx) {
  const { token } = await ctx.params;
  if (token.length < 16) {
    return statusHtml(
      "Link ungültig",
      "Diese Bewerbungsmappe-Adresse ist unvollständig oder ungültig.",
      404,
    );
  }
  const pub = await prisma.portfolioPublication.findUnique({
    where: { tokenHash: hashToken(token) },
  });
  if (!pub) {
    return statusHtml(
      "Bewerbungsmappe nicht gefunden",
      "Unter diesem Link ist keine Bewerbungsmappe hinterlegt.",
      404,
    );
  }
  if (pub.status !== "published" || pub.revokedAt) {
    return statusHtml(
      "Link wurde deaktiviert",
      "Diese Version der Bewerbungsmappe wurde vom Bewerber ersetzt oder deaktiviert.",
      410,
      "Falls Sie einen neueren QR-Code oder Link erhalten haben, verwenden Sie bitte diesen.",
    );
  }

  let htmlPath: string | undefined;
  try {
    const snap = JSON.parse(pub.snapshotJson) as { htmlPath?: string };
    htmlPath = snap.htmlPath;
  } catch {
    htmlPath = undefined;
  }
  if (!htmlPath) {
    return statusHtml(
      "Mappe nicht verfügbar",
      "Die Bewerbungsmappe konnte nicht geladen werden.",
      404,
    );
  }

  const resolvedHtml = resolveUploadsPath(htmlPath);
  if (!resolvedHtml) {
    return statusHtml(
      "Mappe nicht verfügbar",
      "Die Bewerbungsmappe konnte nicht geladen werden.",
      404,
    );
  }

  try {
    const html = await readFile(resolvedHtml, "utf8");
    return new NextResponse(html, {
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "private, no-cache",
        "x-robots-tag": "noindex, nofollow, noarchive",
        "referrer-policy": "no-referrer",
        "x-content-type-options": "nosniff",
        "content-security-policy":
          "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data:; media-src 'self'; connect-src 'self'; frame-ancestors 'none'",
      },
    });
  } catch {
    return statusHtml(
      "Mappe nicht verfügbar",
      "Die Datei für diese Bewerbungsmappe wurde nicht gefunden.",
      404,
    );
  }
}
