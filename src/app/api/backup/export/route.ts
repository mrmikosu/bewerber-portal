import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { requireProfile } from "@/lib/profile";
import { backupErrorMessage, exportProfileBackup } from "@/lib/backup";

export async function GET() {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const profile = await requireProfile(s.userId);
    const { zip, filename } = await exportProfileBackup(profile.id);
    return new NextResponse(Buffer.from(zip), {
      headers: {
        "content-type": "application/zip",
        "content-disposition": `attachment; filename="${filename}"`,
        "cache-control": "no-store",
      },
    });
  } catch (e) {
    const code = e instanceof Error ? e.message : "";
    if (code === "PROFILE_NOT_FOUND" || code === "PROFILE_MISSING") {
      return NextResponse.json(
        { error: backupErrorMessage("PROFILE_NOT_FOUND") },
        { status: 404 },
      );
    }
    return NextResponse.json(
      { error: backupErrorMessage(code || "UNKNOWN") },
      { status: 500 },
    );
  }
}
