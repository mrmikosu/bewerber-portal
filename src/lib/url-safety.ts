export function normalizeExternalUrl(raw: unknown):
  | { ok: true; value: string | null }
  | { ok: false; error: string } {
  if (raw === null || raw === undefined) return { ok: true, value: null };
  const s = String(raw).trim();
  if (!s) return { ok: true, value: null };
  const withScheme = /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(s) ? s : `https://${s}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return { ok: false, error: "Nur http:// oder https:// Links erlaubt." };
    }
    return { ok: true, value: parsed.toString() };
  } catch {
    return { ok: false, error: "Ungültige URL." };
  }
}

export function safeHref(raw: string | null | undefined): string | null {
  const res = normalizeExternalUrl(raw);
  return res.ok ? res.value : null;
}
