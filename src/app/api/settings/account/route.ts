import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession, createSession } from "@/lib/session";
import { hashPassword, verifyPassword } from "@/lib/crypto";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  }
  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { email: true, displayName: true },
  });
  if (!user) {
    return NextResponse.json({ error: "Nutzer nicht gefunden" }, { status: 404 });
  }
  return NextResponse.json({
    email: user.email,
    display_name: user.displayName,
  });
}

export async function PATCH(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const displayName =
    body.display_name !== undefined ? String(body.display_name ?? "").trim() : undefined;
  const currentPassword =
    body.current_password !== undefined ? String(body.current_password ?? "") : "";
  const newPassword = body.new_password !== undefined ? String(body.new_password ?? "") : "";

  const user = await prisma.user.findUnique({ where: { id: session.userId } });
  if (!user) {
    return NextResponse.json({ error: "Nutzer nicht gefunden" }, { status: 404 });
  }

  const data: { displayName?: string; passwordHash?: string } = {};

  if (displayName !== undefined) {
    if (!displayName) {
      return NextResponse.json({ error: "Anzeigename darf nicht leer sein." }, { status: 400 });
    }
    data.displayName = displayName;
  }

  if (newPassword) {
    if (newPassword.length < 12) {
      return NextResponse.json(
        { error: "Neues Passwort mindestens 12 Zeichen." },
        { status: 400 },
      );
    }
    if (!currentPassword || !(await verifyPassword(currentPassword, user.passwordHash))) {
      return NextResponse.json({ error: "Aktuelles Passwort ist falsch." }, { status: 400 });
    }
    data.passwordHash = await hashPassword(newPassword);
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "Keine Änderungen." }, { status: 400 });
  }

  const updated = await prisma.user.update({
    where: { id: user.id },
    data,
    select: { id: true, email: true, displayName: true, sessionVersion: true },
  });

  // Refresh session display name cookie payload when name changes
  if (data.displayName) {
    await createSession({
      userId: updated.id,
      email: updated.email,
      displayName: updated.displayName,
      sv: updated.sessionVersion,
    });
  }

  return NextResponse.json({
    email: updated.email,
    display_name: updated.displayName,
    message: data.passwordHash ? "Gespeichert. Passwort wurde geändert." : "Gespeichert.",
  });
}
