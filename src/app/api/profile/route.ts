import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { getProfileForUser, requireProfile } from "@/lib/profile";
import { prisma } from "@/lib/db";

export async function GET() {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await getProfileForUser(s.userId);
  return NextResponse.json(profile);
}

export async function PATCH(req: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  const profile = await requireProfile(s.userId);
  const updated = await prisma.profile.update({
    where: { id: profile.id },
    data: {
      firstName: body.firstName ?? profile.firstName,
      lastName: body.lastName ?? profile.lastName,
      phone: body.phone ?? profile.phone,
      city: body.city ?? profile.city,
      street: body.street ?? profile.street,
      postalCode: body.postalCode ?? profile.postalCode,
      country: body.country ?? profile.country,
      shortBio: body.shortBio ?? profile.shortBio,
      linkedinUrl: body.linkedinUrl ?? profile.linkedinUrl,
      websiteUrl: body.websiteUrl ?? profile.websiteUrl,
    },
    include: { careers: true },
  });
  return NextResponse.json(updated);
}
