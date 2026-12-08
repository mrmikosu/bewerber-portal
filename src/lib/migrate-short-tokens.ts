import { rename, access } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/db";
import { hashToken, newToken } from "@/lib/crypto";

function looksShort(token: string) {
  return /^[A-Za-z0-9_-]{20,24}$/.test(token);
}

async function exists(p: string) {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

export async function migrateShortTokens() {
  const errors: string[] = [];
  let publications = 0;
  let skipped = 0;
  const root = path.join(process.cwd(), "uploads", "mappen");

  const pubs = await prisma.portfolioPublication.findMany({
    where: { status: "published" },
  });

  for (const pub of pubs) {
    const oldTok = pub.publicToken;
    if (!oldTok) {
      errors.push(`publication ${pub.id}: missing publicToken`);
      continue;
    }
    if (looksShort(oldTok)) {
      skipped += 1;
      continue;
    }
    const next = newToken();
    try {
      const htmlOld = path.join(root, `${oldTok}.html`);
      const htmlNew = path.join(root, `${next}.html`);
      const dirOld = path.join(root, oldTok);
      const dirNew = path.join(root, next);
      if (!(await exists(htmlOld))) {
        errors.push(`publication ${pub.id}: missing html ${oldTok}.html`);
        continue;
      }
      await rename(htmlOld, htmlNew);
      if (await exists(dirOld)) await rename(dirOld, dirNew);
      await prisma.portfolioPublication.update({
        where: { id: pub.id },
        data: {
          publicToken: next,
          tokenHash: hashToken(next),
          snapshotJson: pub.snapshotJson.split(oldTok).join(next),
        },
      });
      publications += 1;
    } catch (e) {
      errors.push(`publication ${pub.id}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  return { publications, skipped, qr_codes: 0, errors };
}
