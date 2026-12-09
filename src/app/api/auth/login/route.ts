import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { verifyPassword } from "@/lib/crypto";
import { createSession } from "@/lib/session";
import { AUTH_CLOSED_MESSAGE, AUTH_LOGIN_ENABLED } from "@/lib/auth-access";
import { ensureAdminBootstrap, provisionFirstUserIfEmpty } from "@/lib/admin";
import {
  clientIpFromRequest,
  rateLimit,
  rateLimitResponse,
} from "@/lib/rate-limit";

export async function POST(req: Request) {
  if (!AUTH_LOGIN_ENABLED) {
    return NextResponse.json({ error: AUTH_CLOSED_MESSAGE }, { status: 403 });
  }
  const limited = rateLimit(`auth:login:${clientIpFromRequest(req)}`, 20, 15 * 60_000);
  if (!limited.ok) return rateLimitResponse(limited.retryAfterSec);
  const body = await req.json();
  const email = String(body.email ?? "")
    .trim()
    .toLowerCase();
  const password = String(body.password ?? "");

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    const bootstrapped = await provisionFirstUserIfEmpty({ email, password });
    if (!bootstrapped) {
      return NextResponse.json({ error: "Ungültige Zugangsdaten" }, { status: 401 });
    }
    await createSession({
      userId: bootstrapped.id,
      email: bootstrapped.email,
      displayName: bootstrapped.displayName,
      sv: bootstrapped.sessionVersion,
    });
    return NextResponse.json({
      id: bootstrapped.id,
      email: bootstrapped.email,
      display_name: bootstrapped.displayName,
      bootstrapped: true,
    });
  }

  if (!(await verifyPassword(password, user.passwordHash))) {
    return NextResponse.json({ error: "Ungültige Zugangsdaten" }, { status: 401 });
  }
  if (!user.emailVerifiedAt) {
    return NextResponse.json(
      { error: "E-Mail noch nicht verifiziert" },
      { status: 400 },
    );
  }
  await ensureAdminBootstrap(user.id);
  const fresh = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
    select: { id: true, email: true, displayName: true, sessionVersion: true },
  });
  await createSession({
    userId: fresh.id,
    email: fresh.email,
    displayName: fresh.displayName,
    sv: fresh.sessionVersion,
  });
  return NextResponse.json({
    id: fresh.id,
    email: fresh.email,
    display_name: fresh.displayName,
  });
}
