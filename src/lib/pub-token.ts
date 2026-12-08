/** Extract public Mappe token from publication row / snapshot htmlPath. */
export function resolvePubToken(pub: {
  publicToken: string | null;
  snapshotJson: string;
}): string | null {
  if (pub.publicToken) return pub.publicToken;
  try {
    const snap = JSON.parse(pub.snapshotJson) as { htmlPath?: string };
    const match = snap.htmlPath?.match(/(?:^|[/\\])([^/\\]+)\.html$/i);
    return match ? match[1]! : null;
  } catch {
    return null;
  }
}
