import { prisma } from "@/lib/db";

export async function getProfileForUser(userId: string) {
  return prisma.profile.findUnique({
    where: { userId },
    include: { careers: { orderBy: [{ sortOrder: "asc" }, { startDate: "desc" }] } },
  });
}

export async function requireProfile(userId: string) {
  const profile = await getProfileForUser(userId);
  if (!profile) throw new Error("PROFILE_MISSING");
  return profile;
}
