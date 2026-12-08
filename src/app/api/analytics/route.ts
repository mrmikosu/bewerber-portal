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
      total_doc_clicks: 0,
      devices: { mobile: 0, tablet: 0, desktop: 0, unknown: 0 },
      by_qr: [],
      by_doc: [],
    });
  }

  const qrScope = {
    OR: [
      { shortCard: { profileId: profile.id } },
      { publicationId: { in: pubIds } },
    ],
  };

  const [sessionAgg, qrs, docEvents, deviceGroups, lastScans, sessionByQr] =
    await Promise.all([
      prisma.pageSession.aggregate({
        where: { publicationId: { in: pubIds } },
        _count: { _all: true },
        _avg: { activeMs: true },
      }),
      prisma.qrCode.findMany({
        where: qrScope,
        orderBy: { createdAt: "desc" },
        include: {
          _count: {
            select: {
              scanEvents: true,
              pageSessions: true,
              documentEvents: true,
            },
          },
        },
      }),
      prisma.documentEvent.findMany({
        where: { publicationId: { in: pubIds } },
        select: { docId: true, docTitle: true, disposition: true },
      }),
      prisma.scanEvent.groupBy({
        by: ["deviceType"],
        where: { qrCode: qrScope },
        _count: { _all: true },
      }),
      prisma.scanEvent.groupBy({
        by: ["qrCodeId"],
        where: {
          qrCodeId: { not: null },
          qrCode: qrScope,
        },
        _max: { occurredAt: true },
      }),
      prisma.pageSession.groupBy({
        by: ["qrCodeId"],
        where: {
          qrCodeId: { not: null },
          publicationId: { in: pubIds },
        },
        _avg: { activeMs: true },
      }),
    ]);

  const devices = { mobile: 0, tablet: 0, desktop: 0, unknown: 0 };
  for (const g of deviceGroups) {
    const key =
      g.deviceType === "mobile" ||
      g.deviceType === "tablet" ||
      g.deviceType === "desktop"
        ? g.deviceType
        : "unknown";
    devices[key] += g._count._all;
  }

  const lastScanMap = new Map(
    lastScans
      .filter((r) => r.qrCodeId)
      .map((r) => [r.qrCodeId!, r._max.occurredAt] as const),
  );
  const avgDwellMap = new Map(
    sessionByQr
      .filter((r) => r.qrCodeId)
      .map((r) => [r.qrCodeId!, r._avg.activeMs ?? 0] as const),
  );

  let totalScans = 0;
  const byQr = qrs.map((q) => {
    totalScans += q._count.scanEvents;
    return {
      qr_code_id: q.id,
      copy_code: q.copyCode,
      recipient_name: q.recipientName,
      label: q.label,
      status: q.status,
      scans: q._count.scanEvents,
      sessions: q._count.pageSessions,
      doc_clicks: q._count.documentEvents,
      avg_dwell_ms: avgDwellMap.get(q.id) ?? 0,
      last_scan_at: lastScanMap.get(q.id) ?? null,
    };
  });

  byQr.sort((a, b) => b.scans - a.scans || b.sessions - a.sessions);

  const docMap = new Map<
    string,
    { doc_id: string; doc_title: string; views: number; downloads: number; total: number }
  >();
  for (const ev of docEvents) {
    const cur = docMap.get(ev.docId) ?? {
      doc_id: ev.docId,
      doc_title: ev.docTitle,
      views: 0,
      downloads: 0,
      total: 0,
    };
    if (ev.disposition === "download") cur.downloads++;
    else cur.views++;
    cur.total++;
    docMap.set(ev.docId, cur);
  }
  const byDoc = [...docMap.values()].sort((a, b) => b.total - a.total);

  return NextResponse.json({
    total_scans: totalScans,
    total_sessions: sessionAgg._count._all,
    avg_dwell_ms: sessionAgg._avg.activeMs ?? 0,
    total_doc_clicks: docEvents.length,
    devices,
    by_qr: byQr,
    by_doc: byDoc,
  });
}
