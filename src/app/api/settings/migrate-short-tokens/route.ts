import { NextResponse } from "next/server";
import { isUserAdmin } from "@/lib/admin";
import { migrateShortTokens } from "@/lib/migrate-short-tokens";
import { getSession } from "@/lib/session";

export async function POST() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  if (!(await isUserAdmin(session.userId))) {
    return NextResponse.json({ error: "Nur Admins." }, { status: 403 });
  }
  const result = await migrateShortTokens();
  return NextResponse.json({
    ...result,
    warning:
      "Mappe-Links (/m/) wurden gekürzt. Druckkarten-Serien bitte neu erzeugen, damit QR-Ziele (/q/) ebenfalls kurz sind. Alte lange Mappe-URLs sind ungültig.",
  });
}
