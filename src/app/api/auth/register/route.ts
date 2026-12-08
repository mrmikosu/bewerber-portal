import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { hashPassword, hashToken, newToken } from "@/lib/crypto";
import { AUTH_REGISTER_CLOSED_MESSAGE, AUTH_REGISTER_ENABLED } from "@/lib/auth-access";
import {
  clientIpFromRequest,
  rateLimit,
  rateLimitResponse,
} from "@/lib/rate-limit";

export async function POST(req: Request) {
  if (!AUTH_REGISTER_ENABLED) {
    return NextResponse.json({ error: AUTH_REGISTER_CLOSED_MESSAGE }, { status: 403 });
  }
  const limited = rateLimit(`auth:register:${clientIpFromRequest(req)}`, 10, 15 * 60_000);
  if (!limited.ok) return rateLimitResponse(limited.retryAfterSec);
  const body = await req.json();
  const email = String(body.email ?? "")
    .trim()
    .toLowerCase();
  const password = String(body.password ?? "");
  const displayName = String(body.display_name ?? "").trim();
  const firstName = String(body.first_name ?? "Vorname").trim() || "Vorname";
  const lastName = String(body.last_name ?? "Nachname").trim() || "Nachname";

  if (!email.includes("@") || password.length < 12 || !displayName) {
    return NextResponse.json(
      { error: "Validierung fehlgeschlagen (Passwort min. 12 Zeichen)." },
      { status: 400 },
    );
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return NextResponse.json({ error: "E-Mail bereits registriert." }, { status: 400 });
  }

  const passwordHash = await hashPassword(password);
  const raw = newToken();
  const adminCount = await prisma.user.count({ where: { isAdmin: true } });
  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      displayName,
      isAdmin: adminCount === 0,
      profile: {
        create: { firstName, lastName },
      },
      verifyTokens: {
        create: {
          tokenHash: hashToken(raw),
          expiresAt: new Date(Date.now() + 48 * 3600_000),
        },
      },
    },
  });

  const appUrl = process.env.APP_URL ?? "http://localhost:3000";
  const verifyUrl = `${appUrl}/verify?token=${raw}`;
  if (process.env.NODE_ENV === "development") {
    console.info(`[verify] ${email} token=${raw} url=${verifyUrl}`);
  }

  const payload: {
    user_id: string;
    message: string;
    verify_url?: string;
  } = {
    user_id: user.id,
    message: "Registriert. Bitte E-Mail verifizieren.",
  };
  // Only expose the verify link in local development (no SMTP in Soft-Launch).
  if (process.env.NODE_ENV === "development") {
    payload.verify_url = verifyUrl;
  }

  return NextResponse.json(payload, { status: 201 });
}
