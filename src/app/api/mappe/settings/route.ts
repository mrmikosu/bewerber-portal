import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { requireProfile } from "@/lib/profile";
import { prisma } from "@/lib/db";
import {
  isPublishTemplate,
  normalizeSections,
  parseSectionsJson,
  TEMPLATE_LABELS,
  PUBLISH_TEMPLATES,
} from "@/lib/mappe";

export async function GET() {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  return NextResponse.json({
    template: isPublishTemplate(profile.publishTemplate)
      ? profile.publishTemplate
      : "dark",
    sections: parseSectionsJson(profile.publishSectionsJson),
    video_crt: profile.publishVideoCrt !== false,
    templates: PUBLISH_TEMPLATES.map((id) => ({
      id,
      label: TEMPLATE_LABELS[id],
    })),
  });
}

export async function PATCH(req: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const profile = await requireProfile(s.userId);
  const body = await req.json();

  const data: {
    publishTemplate?: string;
    publishSectionsJson?: string;
    publishVideoCrt?: boolean;
  } = {};

  if (body.template !== undefined) {
    if (!isPublishTemplate(body.template)) {
      return NextResponse.json({ error: "Ungültige Vorlage" }, { status: 400 });
    }
    data.publishTemplate = body.template;
  }

  if (body.sections !== undefined) {
    const sections = normalizeSections(body.sections);
    if (!sections) {
      return NextResponse.json({ error: "Ungültige Sektionen" }, { status: 400 });
    }
    data.publishSectionsJson = JSON.stringify(sections);
  }

  if (body.video_crt !== undefined || body.videoCrt !== undefined) {
    data.publishVideoCrt = Boolean(body.video_crt ?? body.videoCrt);
  }

  if (!Object.keys(data).length) {
    return NextResponse.json({ error: "Keine Änderungen" }, { status: 400 });
  }

  const updated = await prisma.profile.update({
    where: { id: profile.id },
    data,
  });

  return NextResponse.json({
    template: updated.publishTemplate,
    sections: parseSectionsJson(updated.publishSectionsJson),
    video_crt: updated.publishVideoCrt !== false,
  });
}
