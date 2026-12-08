import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { hashPassword, hashToken, newToken } from "@/lib/crypto";

export async function POST(req: Request) {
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
  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      displayName,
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
  console.info(`[verify] ${email} token=${raw}`);

  return NextResponse.json(
    {
      user_id: user.id,
      message: "Registriert. Bitte E-Mail verifizieren.",
      verify_url: `${appUrl}/verify?token=${raw}`,
      dev_verify_token: raw,
    },
    { status: 201 },
  );
}
