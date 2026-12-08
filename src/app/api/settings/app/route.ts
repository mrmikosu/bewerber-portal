import { NextResponse } from "next/server";
import { isUserAdmin } from "@/lib/admin";
import {
  getAppBaseUrl,
  normalizeBaseUrl,
  resolvePublicOrigin,
  setAppBaseUrl,
} from "@/lib/app-config";
import { getSession } from "@/lib/session";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  }
  const isAdmin = await isUserAdmin(session.userId);
  const base = (await getAppBaseUrl()) ?? "";
  return NextResponse.json({
    public_base_url: base,
    base_url: base,
    effective_base_url: await resolvePublicOrigin(req),
    env_app_url: (process.env.APP_URL ?? "").trim().replace(/\/$/, "") || null,
    is_admin: isAdmin,
  });
}

export async function PATCH(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  }
  if (!(await isUserAdmin(session.userId))) {
    return NextResponse.json(
      { error: "Nur Admins dürfen die Basis-URL ändern." },
      { status: 403 },
    );
  }

  const body = await req.json().catch(() => ({}));
  const raw = String(body.public_base_url ?? "").trim();

  try {
    if (!raw) {
      await setAppBaseUrl(null, session.userId);
      const effective = await resolvePublicOrigin(req);
      return NextResponse.json({
        public_base_url: "",
        effective_base_url: effective,
        message: "Basis-URL zurückgesetzt (Fallback APP_URL / Request-Origin).",
      });
    }
    const normalized = normalizeBaseUrl(raw);
    if (!normalized) {
      return NextResponse.json(
        { error: "Ungültige Basis-URL. Bitte http(s)://… ohne Pfad angeben." },
        { status: 400 },
      );
    }
    const saved = await setAppBaseUrl(normalized, session.userId);
    return NextResponse.json({
      public_base_url: saved ?? "",
      effective_base_url: saved ?? (await resolvePublicOrigin(req)),
      message: "Basis-URL gespeichert. Betrifft neue QR-Codes und neu veröffentlichte Mappen.",
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Speichern fehlgeschlagen" },
      { status: 400 },
    );
  }
}
