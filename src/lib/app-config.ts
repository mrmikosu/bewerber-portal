import { prisma } from "@/lib/db";
import { readFile } from "fs/promises";
import path from "path";

const SETTINGS_ID = "default";
const LEGACY_PATH = path.join(process.cwd(), "uploads", "app-config.json");

function normalizeBaseUrl(raw: string): string | null {
  const trimmed = raw.trim().replace(/\/$/, "");
  if (!trimmed) return null;
  try {
    const u = new URL(trimmed);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    return `${u.protocol}//${u.host}`;
  } catch {
    return null;
  }
}

async function ensureSettingsRow() {
  const existing = await prisma.appSettings.findUnique({ where: { id: SETTINGS_ID } });
  if (existing) return existing;
  // One-time import from legacy JSON if present
  let baseUrl: string | null = null;
  try {
    const raw = await readFile(LEGACY_PATH, "utf8");
    const parsed = JSON.parse(raw) as { publicBaseUrl?: string };
    if (parsed.publicBaseUrl) baseUrl = normalizeBaseUrl(parsed.publicBaseUrl);
  } catch {
    /* no legacy file */
  }
  return prisma.appSettings.create({
    data: { id: SETTINGS_ID, baseUrl },
  });
}

export async function getAppBaseUrl(): Promise<string | null> {
  const row = await ensureSettingsRow();
  return row.baseUrl;
}

export async function setAppBaseUrl(
  raw: string | null,
  userId: string,
): Promise<string | null> {
  await ensureSettingsRow();
  let baseUrl: string | null = null;
  if (raw && raw.trim()) {
    baseUrl = normalizeBaseUrl(raw.trim());
    if (!baseUrl) throw new Error("Ungültige Basis-URL (http/https erwartet).");
  }
  const updated = await prisma.appSettings.update({
    where: { id: SETTINGS_ID },
    data: { baseUrl, updatedByUserId: userId },
  });
  return updated.baseUrl;
}

/**
 * Public origin for Mappe/QR links.
 * Priority: AppSettings.baseUrl → APP_URL → (TRUST_PROXY=1 ? forwarded) → request origin → localhost.
 */
export async function resolvePublicOrigin(req?: Request): Promise<string> {
  const fromDb = await getAppBaseUrl();
  if (fromDb) return fromDb.replace(/\/$/, "");

  const fromEnv = (process.env.APP_URL ?? "").trim().replace(/\/$/, "");
  if (fromEnv) {
    const normalized = normalizeBaseUrl(fromEnv);
    if (normalized) return normalized;
  }

  if (req) {
    if (process.env.TRUST_PROXY === "1") {
      const proto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
      const host =
        req.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
        req.headers.get("host")?.trim();
      if (proto && host && (proto === "http" || proto === "https")) {
        const normalized = normalizeBaseUrl(`${proto}://${host}`);
        if (normalized) return normalized;
      }
    }
    try {
      return new URL(req.url).origin;
    } catch {
      /* ignore */
    }
  }
  return "http://localhost:3000";
}

export { normalizeBaseUrl };
