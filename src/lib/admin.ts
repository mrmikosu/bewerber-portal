import { prisma } from "@/lib/db";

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
