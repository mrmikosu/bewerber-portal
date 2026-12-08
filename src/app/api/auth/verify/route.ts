import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { hashToken } from "@/lib/crypto";

export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token") ?? "";
  if (token.length < 16) {
    return NextResponse.json({ error: "Ungültiger Token" }, { status: 400 });
  }
  const row = await prisma.emailVerificationToken.findUnique({
    where: { tokenHash: hashToken(token) },
  });
  if (!row || row.expiresAt < new Date()) {
    return NextResponse.json({ error: "Token ungültig/abgelaufen" }, { status: 400 });
  }
  if (row.usedAt) {
    return NextResponse.json({ status: "already_verified" });
  }
  await prisma.$transaction([
    prisma.user.update({
      where: { id: row.userId },
      data: { emailVerifiedAt: new Date() },
    }),
    prisma.emailVerificationToken.update({
      where: { id: row.id },
      data: { usedAt: new Date() },
    }),
  ]);
  return NextResponse.json({ status: "verified" });
}
