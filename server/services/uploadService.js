"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.unlinkUnreferencedUpload = unlinkUnreferencedUpload;
const node_fs_1 = __importDefault(require("node:fs"));
const node_path_1 = __importDefault(require("node:path"));
const prisma_1 = require("../config/prisma");
const upload_1 = require("../middleware/upload");
/**
 * Deletes a local uploaded file from disk only when no PropertyImage or UserProfile
 * still references it. Seed images (seed-*.jpg) and external URLs are never removed,
 * and only basenames inside UPLOAD_DIR are eligible (path traversal safe).
 */
async function unlinkUnreferencedUpload(url) {
    if (!url || !url.startsWith('/uploads/'))
        return;
    const filename = node_path_1.default.basename(url);
    if (!filename || filename.startsWith('seed-'))
        return;
    const storageUrl = `/uploads/${filename}`;
    try {
        const [imageRefs, avatarRefs] = await Promise.all([
            prisma_1.prisma.propertyImage.count({ where: { url: storageUrl } }),
            prisma_1.prisma.userProfile.count({ where: { avatarUrl: storageUrl } }),
        ]);
        if (imageRefs > 0 || avatarRefs > 0)
            return;
        await node_fs_1.default.promises.unlink(node_path_1.default.join(upload_1.UPLOAD_DIR, filename)).catch(() => undefined);
    }
    catch {
        // Never fail a successful database operation because of a filesystem cleanup issue.
    }
}

