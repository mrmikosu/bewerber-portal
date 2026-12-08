import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { AUTH_PUBLIC_ENABLED } from "@/lib/auth-access";
import { getSession, createSession } from "@/lib/session";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  }
  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { email: true, displayName: true, isAdmin: true },
  });
  if (!user) {
    return NextResponse.json({ error: "Nutzer nicht gefunden" }, { status: 404 });
  }
  return NextResponse.json({
    email: user.email,
    display_name: user.displayName,
    is_admin: user.isAdmin,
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
  const emailRaw =
    body.email !== undefined ? String(body.email ?? "").trim().toLowerCase() : undefined;

  const user = await prisma.user.findUnique({ where: { id: session.userId } });
  if (!user) {
    return NextResponse.json({ error: "Nutzer nicht gefunden" }, { status: 404 });
  }

  const data: {
    displayName?: string;
    email?: string;
    emailVerifiedAt?: Date | null;
  } = {};

  if (displayName !== undefined) {
    if (!displayName) {
      return NextResponse.json({ error: "Anzeigename darf nicht leer sein." }, { status: 400 });
    }
    if (displayName !== user.displayName) {
      data.displayName = displayName;
    }
  }

  let emailChangedUnderClosedAuth = false;

  if (emailRaw !== undefined) {
    if (!emailRaw.includes("@")) {
      return NextResponse.json({ error: "Ungültige E-Mail-Adresse." }, { status: 400 });
    }
    if (emailRaw !== user.email) {
      const taken = await prisma.user.findUnique({ where: { email: emailRaw } });
      if (taken) {
        return NextResponse.json({ error: "E-Mail bereits vergeben." }, { status: 409 });
      }
      data.email = emailRaw;
      if (AUTH_PUBLIC_ENABLED) {
        data.emailVerifiedAt = null;
      } else {
        emailChangedUnderClosedAuth = true;
      }
    }
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "Keine Änderungen." }, { status: 400 });
  }

  const updated = await prisma.user.update({
    where: { id: user.id },
    data,
    select: {
      id: true,
      email: true,
      displayName: true,
      sessionVersion: true,
      isAdmin: true,
    },
  });

  if (data.displayName !== undefined || data.email !== undefined) {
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
    is_admin: updated.isAdmin,
    message: emailChangedUnderClosedAuth
      ? "Gespeichert. E-Mail geändert (Verifizierung übersprungen — Auth geschlossen)."
      : "Gespeichert.",
  });
}
