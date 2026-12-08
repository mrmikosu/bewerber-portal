type Bucket = { hits: number[] };

const buckets = new Map<string, Bucket>();

/** Best-effort client IP. Honours x-forwarded-* only when TRUST_PROXY=1. */
export function clientIpFromRequest(req: Request): string {
  if (process.env.TRUST_PROXY === "1") {
    const forwarded = req.headers.get("x-forwarded-for");
    if (forwarded) {
      const first = forwarded.split(",")[0]?.trim();
      if (first) return first;
    }
    const real = req.headers.get("x-real-ip")?.trim();
    if (real) return real;
  }
  return "local";
}

/**
 * Simple in-memory sliding window. Fine for soft-launch single-node;
 * not shared across processes.
 */
export function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
): { ok: true } | { ok: false; retryAfterSec: number } {
  const now = Date.now();
  let bucket = buckets.get(key);
  if (!bucket) {
    bucket = { hits: [] };
    buckets.set(key, bucket);
  }
  bucket.hits = bucket.hits.filter((t) => now - t < windowMs);
  if (bucket.hits.length >= limit) {
    const oldest = bucket.hits[0] ?? now;
    return {
      ok: false,
      retryAfterSec: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)),
    };
  }
  bucket.hits.push(now);
  return { ok: true };
}

export function rateLimitResponse(retryAfterSec: number) {
  return Response.json(
    { error: "Zu viele Anfragen. Bitte kurz warten." },
    {
      status: 429,
      headers: { "retry-after": String(retryAfterSec) },
    },
  );
}
