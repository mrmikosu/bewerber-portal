/**
 * Create / reset the soft-launch admin user (verified).
 *
 * Usage (on server, from app dir with .env loaded):
 *   node scripts/bootstrap-admin.mjs
 *   ADMIN_EMAIL=... ADMIN_PASSWORD=... ADMIN_NAME=... node scripts/bootstrap-admin.mjs
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const EMAIL = process.env.ADMIN_EMAIL || "bewerbung@wollgramm.de";
const PASSWORD = process.env.ADMIN_PASSWORD || "Wollgramm2026!";
const NAME = process.env.ADMIN_NAME || "Michael Wollgramm";

const prisma = new PrismaClient();

async function main() {
  if (PASSWORD.length < 10) {
    throw new Error("ADMIN_PASSWORD must be at least 10 characters");
  }
  const passwordHash = await bcrypt.hash(PASSWORD, 12);
  const user = await prisma.user.upsert({
    where: { email: EMAIL },
    create: {
      email: EMAIL,
      passwordHash,
      displayName: NAME,
      emailVerifiedAt: new Date(),
      sessionVersion: 0,
    },
    update: {
      passwordHash,
      displayName: NAME,
      emailVerifiedAt: new Date(),
      sessionVersion: { increment: 1 },
    },
  });

  const profile = await prisma.profile.upsert({
    where: { userId: user.id },
    create: {
      userId: user.id,
      firstName: NAME.split(" ")[0] || "Michael",
      lastName: NAME.split(" ").slice(1).join(" ") || "Wollgramm",
    },
    update: {},
  });

  console.log(
    JSON.stringify(
      {
        ok: true,
        email: EMAIL,
        password: PASSWORD,
        user_id: user.id,
        profile_id: profile.id,
        note: "Password printed once — change it under Einstellungen after login.",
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
