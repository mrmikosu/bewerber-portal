/**
 * Create / reset the soft-launch admin user (verified + isAdmin).
 *
 * Usage (app dir, .env loaded for DATABASE_URL):
 *   ADMIN_EMAIL=a@b.c ADMIN_PASSWORD='…' ADMIN_NAME='Name' node scripts/bootstrap-admin.mjs
 *
 * Set ADMIN_REQUIRE_ENV=1 to forbid hardcoded defaults (used by YunoHost install).
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const requireEnv = process.env.ADMIN_REQUIRE_ENV === "1";
const EMAIL = (process.env.ADMIN_EMAIL || (requireEnv ? "" : "bewerbung@wollgramm.de"))
  .trim()
  .toLowerCase();
const PASSWORD = process.env.ADMIN_PASSWORD || (requireEnv ? "" : "Wollgramm2026!");
const NAME = (process.env.ADMIN_NAME || (requireEnv ? "" : "Michael Wollgramm")).trim();

const prisma = new PrismaClient();

async function main() {
  if (!EMAIL.includes("@")) {
    throw new Error("ADMIN_EMAIL is required (valid email)");
  }
  if (PASSWORD.length < 12) {
    throw new Error("ADMIN_PASSWORD must be at least 12 characters");
  }
  if (!NAME) {
    throw new Error("ADMIN_NAME is required");
  }

  const passwordHash = await bcrypt.hash(PASSWORD, 12);
  const parts = NAME.split(/\s+/);
  const firstName = parts[0] || "Vorname";
  const lastName = parts.slice(1).join(" ") || "Nachname";

  const user = await prisma.user.upsert({
    where: { email: EMAIL },
    create: {
      email: EMAIL,
      passwordHash,
      displayName: NAME,
      emailVerifiedAt: new Date(),
      isAdmin: true,
      sessionVersion: 0,
    },
    update: {
      passwordHash,
      displayName: NAME,
      emailVerifiedAt: new Date(),
      isAdmin: true,
      sessionVersion: { increment: 1 },
    },
  });

  await prisma.profile.upsert({
    where: { userId: user.id },
    create: {
      userId: user.id,
      firstName,
      lastName,
    },
    update: {
      firstName,
      lastName,
    },
  });

  // Demote other admins so install-defined admin is canonical
  await prisma.user.updateMany({
    where: { id: { not: user.id }, isAdmin: true },
    data: { isAdmin: false },
  });

  console.log(
    JSON.stringify(
      {
        ok: true,
        email: EMAIL,
        user_id: user.id,
        display_name: NAME,
        note: "Admin ready — use this email/password at /login",
      },
      null,
      2,
    ),
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
