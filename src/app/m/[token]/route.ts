import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import { prisma } from "@/lib/db";
import { hashToken } from "@/lib/crypto";

type Ctx = { params: Promise<{ token: string }> };

export async function GET(req: Request, ctx: Ctx) {
  const { token } = await ctx.params;
  if (token.length < 16) {
    return new NextResponse("Not found", { status: 404 });
  }
  const pub = await prisma.portfolioPublication.findUnique({
    where: { tokenHash: hashToken(token) },
  });
  if (!pub || pub.status !== "published") {
    return new NextResponse("Not found", { status: 404 });
  }
  const snap = JSON.parse(pub.snapshotJson) as { htmlPath?: string };
  if (!snap.htmlPath) {
    return new NextResponse("Not found", { status: 404 });
  }
  // Preserve ?qr= for dwell attribution by serving HTML as-is
  const html = await readFile(snap.htmlPath, "utf8");
  const url = new URL(req.url);
  const qr = url.searchParams.get("qr");
  // If opened without query but we want QR in script - already reads from location.search
  void qr;
  return new NextResponse(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "content-security-policy":
        "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; media-src 'self'; connect-src 'self' http://localhost:3000",
    },
  });
}
