import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/db";

export async function GET() {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = await prisma.user.findUnique({
    where: { id: s.userId },
    select: { onboardingCompletedAt: true },
  });
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ completed: !!user.onboardingCompletedAt });
}

export async function POST(req: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body || typeof body.completed !== "boolean") {
    return NextResponse.json(
      { error: "completed (boolean) erforderlich" },
      { status: 400 },
    );
  }
  const user = await prisma.user.update({
    where: { id: s.userId },
    data: { onboardingCompletedAt: body.completed ? new Date() : null },
    select: { onboardingCompletedAt: true },
  });
  return NextResponse.json({ completed: !!user.onboardingCompletedAt });
}
