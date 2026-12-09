import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/crypto";

/**
 * Soft-launch: if the database has no users yet, create a verified admin
 * from the credentials submitted on the first login attempt.
 */
export async function provisionFirstUserIfEmpty(opts: {
  email: string;
  password: string;
  displayName?: string;
}): Promise<{ id: string; email: string; displayName: string; sessionVersion: number } | null> {
  const count = await prisma.user.count();
  if (count > 0) return null;
  if (!opts.email.includes("@") || opts.password.length < 10) return null;

  const passwordHash = await hashPassword(opts.password);
  const displayName =
    opts.displayName?.trim() ||
    opts.email.split("@")[0] ||
    "Admin";
  const parts = displayName.split(/\s+/);
  const firstName = parts[0] || "Vorname";
  const lastName = parts.slice(1).join(" ") || "Nachname";

  const user = await prisma.user.create({
    data: {
      email: opts.email,
      passwordHash,
      displayName,
      emailVerifiedAt: new Date(),
      isAdmin: true,
      sessionVersion: 0,
      profile: {
        create: { firstName, lastName },
      },
    },
    select: {
      id: true,
      email: true,
      displayName: true,
      sessionVersion: true,
    },
  });
  return user;
}

export async function ensureAdminBootstrap(userId: string): Promise<boolean> {
  const admins = await prisma.user.count({ where: { isAdmin: true } });
  if (admins === 0) {
    await prisma.user.update({
      where: { id: userId },
      data: { isAdmin: true },
    });
    return true;
  }
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { isAdmin: true },
  });
  return Boolean(user?.isAdmin);
}

export async function isUserAdmin(userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { isAdmin: true },
  });
  return Boolean(user?.isAdmin);
}
