import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { verifyPassword } from "@/lib/crypto";
import { createSession } from "@/lib/session";

export async function POST(req: Request) {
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
