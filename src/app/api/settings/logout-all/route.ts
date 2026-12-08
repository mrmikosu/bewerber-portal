import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { destroySession, getSession } from "@/lib/session";

export async function POST() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  }
  await prisma.user.update({
    where: { id: session.userId },
    data: { sessionVersion: { increment: 1 } },
  });
  await destroySession();
  return NextResponse.json({ ok: true });
}
