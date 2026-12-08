import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { requireProfile } from "@/lib/profile";
import {
  MAX_BACKUP_BYTES,
  backupErrorMessage,
  previewOrImportBackup,
} from "@/lib/backup";

export async function POST(req: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Ungültige Anfrage" }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "ZIP-Datei erforderlich" }, { status: 400 });
  }
  if (file.size <= 0) {
    return NextResponse.json({ error: "Leere Datei" }, { status: 400 });
  }
  if (file.size > MAX_BACKUP_BYTES) {
    return NextResponse.json(
      { error: "Backup zu groß (max. 120 MB)" },
      { status: 413 },
    );
  }

  const confirmRaw = form.get("confirm");
  const confirm =
    confirmRaw === "true" ||
    confirmRaw === "1" ||
    (typeof confirmRaw === "string" && confirmRaw.toLowerCase() === "yes");

  const zipBytes = new Uint8Array(await file.arrayBuffer());

  try {
    const profile = await requireProfile(s.userId);
    const result = await previewOrImportBackup({
      profileId: profile.id,
      zipBytes,
      confirm,
    });
    return NextResponse.json(result);
  } catch (e) {
    const code = e instanceof Error ? e.message : "";
    const known = [
      "INVALID_ZIP",
      "UNSAFE_PATH",
      "MISSING_META",
      "BAD_JSON",
      "UNSUPPORTED_VERSION",
      "BAD_PROFILE",
      "PROFILE_NOT_FOUND",
    ];
    if (code === "PROFILE_NOT_FOUND" || code === "PROFILE_MISSING") {
      return NextResponse.json(
        { error: backupErrorMessage("PROFILE_NOT_FOUND") },
        { status: 404 },
      );
    }
    if (known.includes(code)) {
      return NextResponse.json({ error: backupErrorMessage(code) }, { status: 400 });
    }
    return NextResponse.json(
      { error: backupErrorMessage(code || "UNKNOWN") },
      { status: 500 },
    );
  }
}
