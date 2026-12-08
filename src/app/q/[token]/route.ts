import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { hashToken } from "@/lib/crypto";
import {
  detectDeviceType,
  isPreviewBot,
  publicStatusPageHtml,
} from "@/lib/safe-media";
import { resolvePublicOrigin } from "@/lib/app-config";
import { resolvePubToken } from "@/lib/pub-token";

type Ctx = { params: Promise<{ token: string }> };

function htmlError(title: string, message: string, status: number, hint?: string) {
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

export async function GET(req: Request, ctx: Ctx) {
  const { token } = await ctx.params;
  if (token.length < 16) {
    return htmlError(
      "Ungültiger QR-Link",
      "Dieser QR-Code ist unvollständig oder ungültig.",
      400,
    );
  }

  const qr = await prisma.qrCode.findUnique({
    where: { tokenHash: hashToken(token) },
    include: {
      publication: true,
      shortCard: { select: { profileId: true } },
    },
  });

  if (!qr) {
    return htmlError(
      "QR-Code nicht gefunden",
      "Zu diesem QR-Code gibt es keine aktive Bewerbungsmappe.",
      404,
    );
  }

  if (qr.status !== "active") {
    return htmlError(
      "QR-Code pausiert",
      "Dieser individuelle Zugang wurde vom Bewerber vorübergehend deaktiviert.",
      410,
      "Bitte nutzen Sie den direkten Kontakt auf der Druckkarte.",
    );
  }

  // Always resolve the profile's CURRENT active publication so printed QR codes stay valid across updates
  const profileId = qr.shortCard?.profileId ?? qr.publication.profileId;
  const activePub =
    qr.publication.status === "published" && !qr.publication.revokedAt
      ? qr.publication
      : await prisma.portfolioPublication.findFirst({
          where: { profileId, status: "published", revokedAt: null },
          orderBy: { publishedAt: "desc" },
        });

  if (!activePub) {
    return htmlError(
      "Bewerbungsmappe aktuell offline",
      "Die verknüpfte Bewerbungsmappe ist derzeit nicht öffentlich erreichbar.",
      404,
      "Bitte versuchen Sie es später erneut oder melden Sie sich direkt beim Bewerber.",
    );
  }

  const mappeToken = resolvePubToken(activePub);
  if (!mappeToken) {
    return htmlError(
      "Mappe nicht verfügbar",
      "Die Ziel-Mappe konnte nicht geladen werden.",
      409,
    );
  }

  const ua = req.headers.get("user-agent");
  const purpose =
    req.headers.get("purpose") ??
    req.headers.get("sec-purpose") ??
    req.headers.get("x-purpose");

  if (!isPreviewBot(ua, purpose)) {
    await prisma.scanEvent.create({
      data: {
        qrCodeId: qr.id,
        deviceType: detectDeviceType(ua),
      },
    });
  }

  const origin = await resolvePublicOrigin(req);
  const dest = `${origin}/m/${mappeToken}?qr=${encodeURIComponent(token)}`;
  const res = NextResponse.redirect(dest, 302);
  res.headers.set("cache-control", "no-store");
  res.headers.set("x-robots-tag", "noindex, nofollow, noarchive");
  res.headers.set("referrer-policy", "no-referrer");
  return res;
}
