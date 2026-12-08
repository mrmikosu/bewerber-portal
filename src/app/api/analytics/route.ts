import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { requireProfile } from "@/lib/profile";
import { prisma } from "@/lib/db";

export async function GET() {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const pubs = await prisma.portfolioPublication.findMany({
    where: { profileId: profile.id },
    select: { id: true },
  });
  const pubIds = pubs.map((p) => p.id);
  if (!pubIds.length) {
    return NextResponse.json({
      total_scans: 0,
      total_sessions: 0,
      avg_dwell_ms: 0,
      by_qr: [],
    });
  }

  const qrs = await prisma.qrCode.findMany({
    where: { publicationId: { in: pubIds } },
    include: {
      _count: { select: { scanEvents: true, pageSessions: true } },
      pageSessions: { select: { activeMs: true } },
    },
  });

  const sessions = await prisma.pageSession.findMany({
    where: { publicationId: { in: pubIds } },
    select: { activeMs: true },
  });
  const totalSessions = sessions.length;
  const avg =
    totalSessions === 0
      ? 0
      : sessions.reduce((a, b) => a + b.activeMs, 0) / totalSessions;

  const totalScans = await prisma.scanEvent.count({
    where: { qrCodeId: { in: qrs.map((q) => q.id) } },
  });

  return NextResponse.json({
    total_scans: totalScans,
    total_sessions: totalSessions,
    avg_dwell_ms: avg,
    by_qr: qrs.map((q) => ({
      qr_code_id: q.id,
      label: q.label,
      scans: q._count.scanEvents,
      sessions: q._count.pageSessions,
      avg_dwell_ms:
        q.pageSessions.length === 0
          ? 0
          : q.pageSessions.reduce((a, b) => a + b.activeMs, 0) /
            q.pageSessions.length,
    })),
  });
}
