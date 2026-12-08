import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import { unzipSync, zipSync, strToU8, strFromU8 } from "fflate";
import { prisma } from "@/lib/db";
import { newToken } from "@/lib/crypto";
import {
  resolveProfileOwnedPath,
  resolveUploadsPath,
  safeUnlink,
  toProfileRelative,
} from "@/lib/safe-media";

export const BACKUP_FORMAT = "bewerber-portal-profile-backup";
export const BACKUP_VERSION = 1;
export const MAX_BACKUP_BYTES = 120 * 1024 * 1024;

export type BackupPreview = {
  careers: number;
  references: number;
  documents: number;
  has_photo: boolean;
  has_video: boolean;
  has_qr_logo: boolean;
  warnings: string[];
  exported_at: string | null;
};

type ProfileBackupJson = {
  profile: {
    firstName: string;
    lastName: string;
    headline: string | null;
    claimQuote: string | null;
    skillsJson: string;
    phone: string | null;
    city: string | null;
    street: string | null;
    postalCode: string | null;
    country: string | null;
    shortBio: string | null;
    miniBio: string | null;
    linkedinUrl: string | null;
    websiteUrl: string | null;
    videoMime: string | null;
    qrStyleJson: string;
    publishTemplate: string;
    publishVideoCrt: boolean;
    publishSectionsJson: string;
  };
  careers: Array<{
    kind: string;
    employer: string;
    position: string;
    location: string | null;
    startDate: string;
    endDate: string | null;
    isCurrent: boolean;
    featured: boolean;
    isHighestDegree: boolean;
    description: string | null;
    sortOrder: number;
  }>;
  references: Array<{
    name: string;
    role: string | null;
    url: string | null;
    sortOrder: number;
    logo: string | null;
  }>;
  documents: Array<{
    title: string;
    mimeType: string;
    sizeBytes: number;
    sortOrder: number;
    file: string;
  }>;
  media?: {
    photo?: string | null;
    video?: string | null;
    qrLogo?: string | null;
  };
};

/** Allow only root json files and media/* without traversal. */
export function safeZipPath(name: string): string | null {
  if (typeof name !== "string") return null;
  const n = name.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!n || n.includes("\0")) return null;
  if (n.includes("..")) return null;
  if (n.startsWith("/") || /^[A-Za-z]:/.test(n)) return null;
  if (n === "manifest.json" || n === "profile.json") return n;
  if (n.startsWith("media/")) {
    const rest = n.slice("media/".length);
    if (!rest || rest.includes("..")) return null;
    return n;
  }
  return null;
}

function extOf(filePath: string, fallback: string) {
  const e = path.extname(filePath).toLowerCase();
  return e || fallback;
}

async function tryRead(
  filePath: string | null | undefined,
  profileId?: string,
): Promise<Uint8Array | null> {
  if (!filePath) return null;
  const resolved = profileId
    ? resolveProfileOwnedPath(profileId, filePath)
    : resolveUploadsPath(filePath);
  if (!resolved) return null;
  try {
    const buf = await readFile(resolved);
    return new Uint8Array(buf);
  } catch {
    return null;
  }
}

export async function exportProfileBackup(profileId: string): Promise<{
  zip: Uint8Array;
  filename: string;
}> {
  const profile = await prisma.profile.findUnique({
    where: { id: profileId },
    include: {
      careers: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
      references: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
      documents: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
    },
  });
  if (!profile) throw new Error("PROFILE_NOT_FOUND");

  const files: Record<string, Uint8Array> = {};
  const warnings: string[] = [];

  let photoZip: string | null = null;
  const photoBytes = await tryRead(profile.photoPath, profileId);
  if (profile.photoPath && !photoBytes) {
    warnings.push("Foto-Datei fehlte und wurde weggelassen.");
  } else if (photoBytes) {
    photoZip = `media/photo${extOf(profile.photoPath!, ".jpg")}`;
    files[photoZip] = photoBytes;
  }

  let videoZip: string | null = null;
  const videoBytes = await tryRead(profile.videoPath, profileId);
  if (profile.videoPath && !videoBytes) {
    warnings.push("Video-Datei fehlte und wurde weggelassen.");
  } else if (videoBytes) {
    videoZip = `media/video${extOf(profile.videoPath!, ".mp4")}`;
    files[videoZip] = videoBytes;
  }

  let qrLogoZip: string | null = null;
  const qrBytes = await tryRead(profile.qrLogoPath, profileId);
  if (profile.qrLogoPath && !qrBytes) {
    warnings.push("QR-Logo fehlte und wurde weggelassen.");
  } else if (qrBytes) {
    qrLogoZip = `media/qr-logo${extOf(profile.qrLogoPath!, ".png")}`;
    files[qrLogoZip] = qrBytes;
  }

  const referencesPayload: ProfileBackupJson["references"] = [];
  for (const r of profile.references) {
    let logo: string | null = null;
    if (r.logoPath) {
      const bytes = await tryRead(r.logoPath, profileId);
      if (!bytes) {
        warnings.push(`Referenz-Logo für „${r.name}“ fehlte.`);
      } else {
        logo = `media/references/${r.id}${extOf(r.logoPath, ".png")}`;
        files[logo] = bytes;
      }
    }
    referencesPayload.push({
      name: r.name,
      role: r.role,
      url: r.url,
      sortOrder: r.sortOrder,
      logo,
    });
  }

  const documentsPayload: ProfileBackupJson["documents"] = [];
  for (const d of profile.documents) {
    const bytes = await tryRead(d.filePath, profileId);
    if (!bytes) {
      warnings.push(`Dokument „${d.title}“ fehlte und wurde weggelassen.`);
      continue;
    }
    const file = `media/documents/${d.id}.pdf`;
    files[file] = bytes;
    documentsPayload.push({
      title: d.title,
      mimeType: d.mimeType,
      sizeBytes: d.sizeBytes,
      sortOrder: d.sortOrder,
      file,
    });
  }

  const payload: ProfileBackupJson = {
    profile: {
      firstName: profile.firstName,
      lastName: profile.lastName,
      headline: profile.headline,
      claimQuote: profile.claimQuote,
      skillsJson: profile.skillsJson,
      phone: profile.phone,
      city: profile.city,
      street: profile.street,
      postalCode: profile.postalCode,
      country: profile.country,
      shortBio: profile.shortBio,
      miniBio: profile.miniBio,
      linkedinUrl: profile.linkedinUrl,
      websiteUrl: profile.websiteUrl,
      videoMime: profile.videoMime,
      qrStyleJson: profile.qrStyleJson,
      publishTemplate: profile.publishTemplate,
      publishVideoCrt: profile.publishVideoCrt,
      publishSectionsJson: profile.publishSectionsJson,
    },
    careers: profile.careers.map((c) => ({
      kind: c.kind,
      employer: c.employer,
      position: c.position,
      location: c.location,
      startDate: c.startDate,
      endDate: c.endDate,
      isCurrent: c.isCurrent,
      featured: c.featured,
      isHighestDegree: c.isHighestDegree,
      description: c.description,
      sortOrder: c.sortOrder,
    })),
    references: referencesPayload,
    documents: documentsPayload,
    media: {
      photo: photoZip,
      video: videoZip,
      qrLogo: qrLogoZip,
    },
  };

  const exportedAt = new Date().toISOString();
  const manifest = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt,
    summary: {
      careers: payload.careers.length,
      references: payload.references.length,
      documents: payload.documents.length,
      hasPhoto: !!photoZip,
      hasVideo: !!videoZip,
      hasQrLogo: !!qrLogoZip,
    },
    warnings,
  };

  files["manifest.json"] = strToU8(JSON.stringify(manifest, null, 2));
  files["profile.json"] = strToU8(JSON.stringify(payload, null, 2));

  const zip = zipSync(files, { level: 6 });
  const day = exportedAt.slice(0, 10);
  return { zip, filename: `bewerber-backup-${day}.zip` };
}

function parseZipEntries(zipBytes: Uint8Array): Map<string, Uint8Array> {
  let raw: Record<string, Uint8Array>;
  try {
    raw = unzipSync(zipBytes);
  } catch {
    throw new Error("INVALID_ZIP");
  }
  const out = new Map<string, Uint8Array>();
  for (const [name, data] of Object.entries(raw)) {
    if (name.endsWith("/")) continue;
    const safe = safeZipPath(name);
    if (!safe) {
      throw new Error("UNSAFE_PATH");
    }
    out.set(safe, data);
  }
  return out;
}

function previewFromPayload(
  payload: ProfileBackupJson,
  warnings: string[],
  exportedAt: string | null,
): BackupPreview {
  return {
    careers: payload.careers.length,
    references: payload.references.length,
    documents: payload.documents.length,
    has_photo: Boolean(payload.media?.photo),
    has_video: Boolean(payload.media?.video),
    has_qr_logo: Boolean(payload.media?.qrLogo),
    warnings,
    exported_at: exportedAt,
  };
}

function parsePayload(entries: Map<string, Uint8Array>): {
  payload: ProfileBackupJson;
  warnings: string[];
  exportedAt: string | null;
} {
  const manifestBytes = entries.get("manifest.json");
  const profileBytes = entries.get("profile.json");
  if (!manifestBytes || !profileBytes) {
    throw new Error("MISSING_META");
  }
  let manifest: {
    format?: string;
    version?: number;
    exportedAt?: string;
    warnings?: string[];
  };
  let payload: ProfileBackupJson;
  try {
    manifest = JSON.parse(strFromU8(manifestBytes));
    payload = JSON.parse(strFromU8(profileBytes));
  } catch {
    throw new Error("BAD_JSON");
  }
  if (manifest.format !== BACKUP_FORMAT || manifest.version !== BACKUP_VERSION) {
    throw new Error("UNSUPPORTED_VERSION");
  }
  if (!payload?.profile?.firstName || !payload?.profile?.lastName) {
    throw new Error("BAD_PROFILE");
  }
  if (!Array.isArray(payload.careers)) payload.careers = [];
  if (!Array.isArray(payload.references)) payload.references = [];
  if (!Array.isArray(payload.documents)) payload.documents = [];

  const warnings = Array.isArray(manifest.warnings)
    ? manifest.warnings.map(String)
    : [];

  // Ensure referenced media paths exist in zip when claimed
  for (const key of ["photo", "video", "qrLogo"] as const) {
    const p = payload.media?.[key];
    if (p && !entries.has(p)) {
      warnings.push(`Mediendatei fehlt im ZIP: ${p}`);
      if (payload.media) payload.media[key] = null;
    }
  }
  for (const r of payload.references) {
    if (r.logo && !entries.has(r.logo)) {
      warnings.push(`Referenz-Logo fehlt: ${r.logo}`);
      r.logo = null;
    }
  }
  payload.documents = payload.documents.filter((d) => {
    if (!d.file || !entries.has(d.file)) {
      warnings.push(`Dokument fehlt: ${d.title || d.file}`);
      return false;
    }
    return true;
  });

  return {
    payload,
    warnings,
    exportedAt: typeof manifest.exportedAt === "string" ? manifest.exportedAt : null,
  };
}

export async function previewOrImportBackup(opts: {
  profileId: string;
  zipBytes: Uint8Array;
  confirm: boolean;
}): Promise<BackupPreview & { ok?: true }> {
  const entries = parseZipEntries(opts.zipBytes);
  const { payload, warnings, exportedAt } = parsePayload(entries);
  const preview = previewFromPayload(payload, warnings, exportedAt);
  if (!opts.confirm) return preview;

  const profile = await prisma.profile.findUnique({ where: { id: opts.profileId } });
  if (!profile) throw new Error("PROFILE_NOT_FOUND");

  const uploadDir = path.join(process.cwd(), "uploads", opts.profileId);
  await mkdir(path.join(uploadDir, "docs"), { recursive: true });
  await mkdir(path.join(uploadDir, "refs"), { recursive: true });

  const written: string[] = [];
  try {
    // Prepare new media files first (outside tx) then swap DB in transaction
    let newPhotoPath: string | null = null;
    let newVideoPath: string | null = null;
    let newQrLogoPath: string | null = null;

    if (payload.media?.photo) {
      const bytes = entries.get(payload.media.photo);
      if (bytes) {
        const ext = extOf(payload.media.photo, ".jpg");
        const abs = path.join(uploadDir, `photo-${newToken().slice(0, 12)}${ext}`);
        await writeFile(abs, Buffer.from(bytes));
        written.push(abs);
        newPhotoPath = toProfileRelative(opts.profileId, abs);
      }
    }
    if (payload.media?.video) {
      const bytes = entries.get(payload.media.video);
      if (bytes) {
        const ext = extOf(payload.media.video, ".mp4");
        const abs = path.join(uploadDir, `video-${newToken().slice(0, 12)}${ext}`);
        await writeFile(abs, Buffer.from(bytes));
        written.push(abs);
        newVideoPath = toProfileRelative(opts.profileId, abs);
      }
    }
    if (payload.media?.qrLogo) {
      const bytes = entries.get(payload.media.qrLogo);
      if (bytes) {
        const ext = extOf(payload.media.qrLogo, ".png");
        const abs = path.join(uploadDir, `qr-logo-${newToken().slice(0, 12)}${ext}`);
        await writeFile(abs, Buffer.from(bytes));
        written.push(abs);
        newQrLogoPath = toProfileRelative(opts.profileId, abs);
      }
    }

    const refFiles: Array<{ logoPath: string | null; data: (typeof payload.references)[number] }> =
      [];
    for (const r of payload.references) {
      let logoPath: string | null = null;
      if (r.logo) {
        const bytes = entries.get(r.logo);
        if (bytes) {
          const ext = extOf(r.logo, ".png");
          const abs = path.join(uploadDir, "refs", `ref-${newToken().slice(0, 12)}${ext}`);
          await writeFile(abs, Buffer.from(bytes));
          written.push(abs);
          logoPath = toProfileRelative(opts.profileId, abs);
        }
      }
      refFiles.push({ logoPath, data: r });
    }

    const docFiles: Array<{ filePath: string; data: (typeof payload.documents)[number] }> = [];
    for (const d of payload.documents) {
      const bytes = entries.get(d.file);
      if (!bytes) continue;
      const abs = path.join(uploadDir, "docs", `doc-${newToken().slice(0, 12)}.pdf`);
      await writeFile(abs, Buffer.from(bytes));
      written.push(abs);
      docFiles.push({
        filePath: toProfileRelative(opts.profileId, abs),
        data: d,
      });
    }

    const old = await prisma.profile.findUnique({
      where: { id: opts.profileId },
      include: { careers: true, references: true, documents: true },
    });
    if (!old) throw new Error("PROFILE_NOT_FOUND");

    await prisma.$transaction(async (tx) => {
      await tx.careerEntry.deleteMany({ where: { profileId: opts.profileId } });
      await tx.reference.deleteMany({ where: { profileId: opts.profileId } });
      await tx.portfolioDocument.deleteMany({ where: { profileId: opts.profileId } });

      await tx.profile.update({
        where: { id: opts.profileId },
        data: {
          firstName: String(payload.profile.firstName).slice(0, 80),
          lastName: String(payload.profile.lastName).slice(0, 80),
          headline: payload.profile.headline,
          claimQuote: payload.profile.claimQuote,
          skillsJson: payload.profile.skillsJson || "[]",
          phone: payload.profile.phone,
          city: payload.profile.city,
          street: payload.profile.street,
          postalCode: payload.profile.postalCode,
          country: payload.profile.country,
          shortBio: payload.profile.shortBio,
          miniBio: payload.profile.miniBio,
          linkedinUrl: payload.profile.linkedinUrl,
          websiteUrl: payload.profile.websiteUrl,
          videoMime: payload.profile.videoMime,
          qrStyleJson: payload.profile.qrStyleJson || "{}",
          publishTemplate: payload.profile.publishTemplate || "dark",
          publishVideoCrt: Boolean(payload.profile.publishVideoCrt),
          publishSectionsJson: payload.profile.publishSectionsJson,
          photoPath: newPhotoPath,
          videoPath: newVideoPath,
          qrLogoPath: newQrLogoPath,
        },
      });

      if (payload.careers.length) {
        await tx.careerEntry.createMany({
          data: payload.careers.map((c) => ({
            profileId: opts.profileId,
            kind: c.kind || "job",
            employer: String(c.employer || "").slice(0, 200),
            position: String(c.position || "").slice(0, 200),
            location: c.location,
            startDate: String(c.startDate || ""),
            endDate: c.endDate,
            isCurrent: Boolean(c.isCurrent),
            featured: Boolean(c.featured),
            isHighestDegree: Boolean(c.isHighestDegree),
            description: c.description,
            sortOrder: Number(c.sortOrder) || 0,
          })),
        });
      }

      for (const r of refFiles) {
        await tx.reference.create({
          data: {
            profileId: opts.profileId,
            name: String(r.data.name || "").slice(0, 120),
            role: r.data.role,
            url: r.data.url,
            sortOrder: Number(r.data.sortOrder) || 0,
            logoPath: r.logoPath,
          },
        });
      }

      for (const d of docFiles) {
        await tx.portfolioDocument.create({
          data: {
            profileId: opts.profileId,
            title: String(d.data.title || "Dokument").slice(0, 120),
            filePath: d.filePath,
            mimeType: d.data.mimeType || "application/pdf",
            sizeBytes: Number(d.data.sizeBytes) || 0,
            sortOrder: Number(d.data.sortOrder) || 0,
          },
        });
      }
    });

    // Best-effort cleanup of previous media/docs/refs
    await safeUnlink(old.photoPath, { profileId: opts.profileId });
    await safeUnlink(old.videoPath, { profileId: opts.profileId });
    await safeUnlink(old.qrLogoPath, { profileId: opts.profileId });
    for (const r of old.references) {
      await safeUnlink(r.logoPath, { profileId: opts.profileId });
    }
    for (const d of old.documents) {
      await safeUnlink(d.filePath, { profileId: opts.profileId });
    }

    return { ...preview, ok: true };
  } catch (e) {
    for (const f of written) await safeUnlink(f);
    throw e;
  }
}

export function backupErrorMessage(code: string): string {
  switch (code) {
    case "INVALID_ZIP":
      return "Keine gültige ZIP-Datei.";
    case "UNSAFE_PATH":
      return "Backup enthält ungültige Dateipfade.";
    case "MISSING_META":
      return "Backup unvollständig (manifest/profile fehlen).";
    case "BAD_JSON":
      return "Backup-Metadaten sind beschädigt.";
    case "UNSUPPORTED_VERSION":
      return "Dieses Backup-Format wird nicht unterstützt.";
    case "BAD_PROFILE":
      return "Profil-Daten im Backup sind ungültig.";
    case "PROFILE_NOT_FOUND":
      return "Kein Profil vorhanden.";
    default:
      return "Backup-Verarbeitung fehlgeschlagen.";
  }
}
