import fs from 'node:fs';
import path from 'node:path';
import { prisma } from '../config/prisma';
import { UPLOAD_DIR } from '../middleware/upload';

/**
 * Deletes a local uploaded file from disk only when no PropertyImage or UserProfile
 * still references it. Seed images (seed-*.jpg) and external URLs are never removed,
 * and only basenames inside UPLOAD_DIR are eligible (path traversal safe).
 */
export async function unlinkUnreferencedUpload(url?: string | null): Promise<void> {
  if (!url || !url.startsWith('/uploads/')) return;
  const filename = path.basename(url);
  if (!filename || filename.startsWith('seed-')) return;

  const storageUrl = `/uploads/${filename}`;
  try {
    const [imageRefs, avatarRefs] = await Promise.all([
      prisma.propertyImage.count({ where: { url: storageUrl } }),
      prisma.userProfile.count({ where: { avatarUrl: storageUrl } }),
    ]);
    if (imageRefs > 0 || avatarRefs > 0) return;
    await fs.promises.unlink(path.join(UPLOAD_DIR, filename)).catch(() => undefined);
  } catch {
    // Never fail a successful database operation because of a filesystem cleanup issue.
  }
}
