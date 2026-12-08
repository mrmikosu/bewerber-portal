import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { requireProfile } from "@/lib/profile";
import { parseQrStyle } from "@/lib/qr-style";
import { renderStyledQr } from "@/lib/qr-render";
import { resolveProfileOwnedPath } from "@/lib/safe-media";

export async function POST(req: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const body = await req.json().catch(() => ({}));
  const style = parseQrStyle(body.style ?? body);

  const requestedLogo =
    typeof body.qr_logo_path === "string"
      ? body.qr_logo_path
      : typeof body.series_logo_path === "string"
        ? body.series_logo_path
        : null;

  const safeCustomLogo = resolveProfileOwnedPath(profile.id, requestedLogo);
  const safeProfileLogo = resolveProfileOwnedPath(profile.id, profile.qrLogoPath);

  const logoOverride = {
    photoPath: resolveProfileOwnedPath(profile.id, profile.photoPath),
    qrLogoPath: safeCustomLogo ?? safeProfileLogo,
  };

  try {
    const { png } = await renderStyledQr(
      "https://preview.local/mappe",
      style,
      logoOverride,
      360,
    );
    return new NextResponse(new Uint8Array(png), {
      headers: {
        "content-type": "image/png",
        "cache-control": "no-store",
        "x-content-type-options": "nosniff",
      },
    });
  } catch (err) {
    console.error("qr style preview failed", err);
    return NextResponse.json(
      { error: "QR-Vorschau konnte nicht erzeugt werden" },
      { status: 500 },
    );
  }
}
