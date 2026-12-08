import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

async function applySqlitePragmas(client: PrismaClient) {
  try {
    await client.$queryRawUnsafe("PRAGMA journal_mode=WAL;");
    await client.$queryRawUnsafe("PRAGMA busy_timeout=5000;");
    await client.$queryRawUnsafe("PRAGMA synchronous=NORMAL;");
  } catch {
    /* non-SQLite or unsupported — ignore */
  }
}

void applySqlitePragmas(prisma);

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
