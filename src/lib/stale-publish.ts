/** True when profile content is newer than the last published snapshot. */
export function isPublishStale(
  profileUpdatedAt: Date | string | null | undefined,
  publishedAt: Date | string | null | undefined,
): boolean {
  if (!profileUpdatedAt || !publishedAt) return false;
  const u = new Date(profileUpdatedAt).getTime();
  const p = new Date(publishedAt).getTime();
  if (!Number.isFinite(u) || !Number.isFinite(p)) return false;
  return u > p + 1000; // 1s slack for same-request writes
}
