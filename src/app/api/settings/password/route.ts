import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { createSession, getSession } from "@/lib/session";
import { hashPassword, verifyPassword } from "@/lib/crypto";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  }
  const body = await req.json().catch(() => ({}));
  const currentPassword = String(body.current_password ?? "");
  const newPassword = String(body.new_password ?? "");
  if (newPassword.length < 12) {
    return NextResponse.json(
      { error: "Neues Passwort mindestens 12 Zeichen." },
      { status: 400 },
    );
  }
  const user = await prisma.user.findUnique({ where: { id: session.userId } });
  if (!user || !(await verifyPassword(currentPassword, user.passwordHash))) {
    return NextResponse.json(
      { error: "Aktuelles Passwort ist falsch." },
      { status: 401 },
    );
  }
  const updated = await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash: await hashPassword(newPassword),
      sessionVersion: { increment: 1 },
    },
    select: {
      id: true,
      email: true,
      displayName: true,
      sessionVersion: true,
    },
  });
  await createSession({
    userId: updated.id,
    email: updated.email,
    displayName: updated.displayName,
    sv: updated.sessionVersion,
  });
  return NextResponse.json({ message: "Passwort geändert." });
}
