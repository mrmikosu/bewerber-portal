import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { verifyPassword } from "@/lib/crypto";
import { createSession } from "@/lib/session";
import { AUTH_CLOSED_MESSAGE, AUTH_PUBLIC_ENABLED } from "@/lib/auth-access";
import { ensureAdminBootstrap } from "@/lib/admin";

export async function POST(req: Request) {
  if (!AUTH_PUBLIC_ENABLED) {
    return NextResponse.json({ error: AUTH_CLOSED_MESSAGE }, { status: 403 });
  }
  const body = await req.json();
  const email = String(body.email ?? "")
    .trim()
    .toLowerCase();
  const password = String(body.password ?? "");
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    return NextResponse.json({ error: "Ungültige Zugangsdaten" }, { status: 401 });
  }
  if (!user.emailVerifiedAt) {
    return NextResponse.json(
      { error: "E-Mail noch nicht verifiziert" },
      { status: 400 },
    );
  }
  await ensureAdminBootstrap(user.id);
  await createSession({
    userId: user.id,
    email: user.email,
    displayName: user.displayName,
  });
  return NextResponse.json({
    id: user.id,
    email: user.email,
    display_name: user.displayName,
  });
}
