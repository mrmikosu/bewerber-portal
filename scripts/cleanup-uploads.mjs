#!/usr/bin/env node
/**
 * Orphan cleanup for uploads/.
 *
 * Removes:
 * - empty directories under uploads/
 * - kurzinfos/<id>/ folders without a matching ShortCard
 * - mappen/<token>.html / mappen/<token>/ without a matching publication token
 *
 * Dry-run by default. Pass --apply to delete.
 */
import { readdir, rm, stat } from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { PrismaClient } from "@prisma/client";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const uploads = path.join(root, "uploads");
const apply = process.argv.includes("--apply");
const prisma = new PrismaClient();

async function exists(p) {
  try {
    await stat(p);
    return true;
  } catch {
    return false;
  }
}

async function main() {
  if (!(await exists(uploads))) {
    console.log("Kein uploads/-Ordner — nichts zu tun.");
    return;
  }

  const cards = await prisma.shortCard.findMany({ select: { id: true } });
  const cardIds = new Set(cards.map((c) => c.id));
  const pubs = await prisma.portfolioPublication.findMany({
    select: { publicToken: true, snapshotJson: true },
  });
  const tokens = new Set();
  for (const p of pubs) {
    if (p.publicToken) tokens.add(p.publicToken);
    try {
      const snap = JSON.parse(p.snapshotJson);
      const m = String(snap.htmlPath ?? "").match(/(?:^|[/\\])([^/\\]+)\.html$/i);
      if (m) tokens.add(m[1]);
    } catch {
      /* ignore */
    }
  }

  const planned = [];

  const kurzDir = path.join(uploads, "kurzinfos");
  if (await exists(kurzDir)) {
    for (const name of await readdir(kurzDir)) {
      if (!cardIds.has(name)) {
        planned.push(path.join(kurzDir, name));
      }
    }
  }

  const mappeDir = path.join(uploads, "mappen");
  if (await exists(mappeDir)) {
    for (const name of await readdir(mappeDir)) {
      if (name.endsWith(".html")) {
        const token = name.slice(0, -5);
        if (!tokens.has(token)) planned.push(path.join(mappeDir, name));
      } else if (!tokens.has(name)) {
        planned.push(path.join(mappeDir, name));
      }
    }
  }

  if (!planned.length) {
    console.log("Keine Orphans gefunden.");
    return;
  }

  console.log(`${planned.length} Kandidat(en)${apply ? " — lösche…" : " (dry-run, --apply zum Löschen)"}:`);
  for (const p of planned) {
    console.log(` - ${path.relative(root, p)}`);
    if (apply) await rm(p, { recursive: true, force: true });
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
