import { copyFile, mkdir } from "fs/promises";
import path from "path";
import { resolveProfileOwnedPath, safeRmDir, toUploadsRelative } from "@/lib/safe-media";

/** Copy profile docs/photo/video/ref logos into uploads/mappen/<token>/ as relative snapshot paths. */
export async function materializeMappeSnapshotMedia(opts: {
  profileId: string;
  token: string;
  photoPath: string | null;
  videoPath: string | null;
  documents: Array<{ id: string; title: string; filePath: string; sizeBytes: number }>;
  references: Array<{ id: string; name: string; role: string | null; url: string | null; logoPath: string | null }>;
}): Promise<{
  pubDir: string;
  publishedDocs: Array<{
    id: string;
    title: string;
    fileName: string;
    sizeBytes: number;
    href: string;
  }>;
  snapshotPhotoPath: string | null;
  snapshotVideoPath: string | null;
  snapshotRefLogos: Record<string, string>;
  publishedRefs: Array<{
    id: string;
    name: string;
    role: string | null;
    url: string | null;
    hasLogo: boolean;
    logoHref: string | null;
  }>;
}> {
  const pubDir = path.join(process.cwd(), "uploads", "mappen", opts.token);
  const docsDir = path.join(pubDir, "docs");
  await safeRmDir(docsDir);
  await mkdir(docsDir, { recursive: true });

  const publishedDocs: Array<{
    id: string;
    title: string;
    fileName: string;
    sizeBytes: number;
    href: string;
  }> = [];

  for (const doc of opts.documents) {
    const fileName = `${doc.id}.pdf`;
    const dest = path.join(docsDir, fileName);
    const src = resolveProfileOwnedPath(opts.profileId, doc.filePath);
    if (!src) continue;
    try {
      await copyFile(src, dest);
      publishedDocs.push({
        id: doc.id,
        title: doc.title,
        fileName,
        sizeBytes: doc.sizeBytes,
        href: `/m/${opts.token}/doc/${doc.id}`,
      });
    } catch {
      /* skip missing */
    }
  }

  let snapshotPhotoPath: string | null = null;
  const photoSrc = resolveProfileOwnedPath(opts.profileId, opts.photoPath);
  if (photoSrc) {
    const ext = path.extname(photoSrc) || ".jpg";
    const dest = path.join(pubDir, `photo${ext}`);
    try {
      await copyFile(photoSrc, dest);
      snapshotPhotoPath = toUploadsRelative(dest);
    } catch {
      snapshotPhotoPath = null;
    }
  }

  let snapshotVideoPath: string | null = null;
  const videoSrc = resolveProfileOwnedPath(opts.profileId, opts.videoPath);
  if (videoSrc) {
    const ext = path.extname(videoSrc) || ".mp4";
    const dest = path.join(pubDir, `video${ext}`);
    try {
      await copyFile(videoSrc, dest);
      snapshotVideoPath = toUploadsRelative(dest);
    } catch {
      snapshotVideoPath = null;
    }
  }

  const snapshotRefLogos: Record<string, string> = {};
  const publishedRefs: Array<{
    id: string;
    name: string;
    role: string | null;
    url: string | null;
    hasLogo: boolean;
    logoHref: string | null;
  }> = [];

  for (const ref of opts.references) {
    let hasLogo = false;
    const logoSrc = resolveProfileOwnedPath(opts.profileId, ref.logoPath);
    if (logoSrc) {
      const ext = path.extname(logoSrc) || ".jpg";
      const dest = path.join(pubDir, `ref-${ref.id}${ext}`);
      try {
        await copyFile(logoSrc, dest);
        snapshotRefLogos[ref.id] = toUploadsRelative(dest);
        hasLogo = true;
      } catch {
        hasLogo = false;
      }
    }
    publishedRefs.push({
      id: ref.id,
      name: ref.name,
      role: ref.role,
      url: ref.url,
      hasLogo,
      logoHref: hasLogo ? `/m/${opts.token}/ref/${ref.id}` : null,
    });
  }

  return {
    pubDir,
    publishedDocs,
    snapshotPhotoPath,
    snapshotVideoPath,
    snapshotRefLogos,
    publishedRefs,
  };
}
