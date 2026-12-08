import { PrismaClient } from "@prisma/client";

const p = new PrismaClient();

function infer(employer, position) {
  const hay = `${employer} ${position}`.toLowerCase();
  if (
    /schule|fachhochschul|diplom|studium|bachelor|master|abi|reife|universit|hochschule|ausbildung|lehre/.test(
      hay,
    )
  ) {
    return "education";
  }
  if (/eigenprojekt|projekt|autodidakt/.test(hay)) return "project";
  return "job";
}

function highest(employer, position) {
  return /diplom|master|bachelor|magister/.test(
    `${employer} ${position}`.toLowerCase(),
  );
}

const rows = await p.careerEntry.findMany();
const byProfile = new Map();

for (const r of rows) {
  const kind = infer(r.employer, r.position);
  const isHighestDegree = kind === "education" && highest(r.employer, r.position);
  const featured =
    (kind === "job" && r.sortOrder <= 1) || kind === "project";
  await p.careerEntry.update({
    where: { id: r.id },
    data: { kind, isHighestDegree, featured },
  });
  if (isHighestDegree) {
    const list = byProfile.get(r.profileId) || [];
    list.push(r.id);
    byProfile.set(r.profileId, list);
  }
  console.log(r.sortOrder, kind, isHighestDegree, featured, r.position.slice(0, 50));
}

for (const [profileId, ids] of byProfile) {
  if (ids.length <= 1) continue;
  const entries = await p.careerEntry.findMany({ where: { id: { in: ids } } });
  entries.sort(
    (a, b) =>
      Number(highest(b.employer, b.position)) -
      Number(highest(a.employer, a.position)),
  );
  const keep = entries[0].id;
  await p.careerEntry.updateMany({
    where: { profileId, isHighestDegree: true, NOT: { id: keep } },
    data: { isHighestDegree: false },
  });
}

await p.$disconnect();
