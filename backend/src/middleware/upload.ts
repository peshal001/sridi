import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';
import { env } from '../config/env';
import { AppError } from '../utils/errors';

export const UPLOAD_DIR = env.UPLOAD_DIR
  ? path.resolve(env.UPLOAD_DIR)
  : path.resolve(__dirname, '../../uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);
const ALLOWED_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif']);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`);
  },
});

const fileFilter: multer.Options['fileFilter'] = (_req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  if (ALLOWED_MIME.has(file.mimetype) && ALLOWED_EXT.has(ext)) {
    cb(null, true);
  } else {
    cb(new AppError('Only JPEG, PNG, WebP or AVIF images are allowed', 400));
  }
};

export const uploadImages = multer({
  storage,
  limits: { fileSize: env.MAX_UPLOAD_SIZE_MB * 1024 * 1024, files: env.MAX_UPLOAD_FILES },
  fileFilter,
});

export const uploadAvatar = multer({
  storage,
  limits: { fileSize: env.MAX_UPLOAD_SIZE_MB * 1024 * 1024, files: 1 },
  fileFilter,
});

function formatUploadError(error: unknown): Error {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return new AppError(`Image must be smaller than ${env.MAX_UPLOAD_SIZE_MB} MB`, 413);
    }
    if (error.code === 'LIMIT_FILE_COUNT' || error.code === 'LIMIT_UNEXPECTED_FILE') {
      return new AppError(`You can upload at most ${error.field === 'avatar' ? 1 : env.MAX_UPLOAD_FILES} image(s)`, 400);
    }
    return new AppError(error.message, 400);
  }
  return error instanceof Error ? error : new AppError('Image upload failed', 400);
}

export function uploadImagesHandler(req: Request, res: Response, next: NextFunction) {
  uploadImages.array('images', env.MAX_UPLOAD_FILES)(req, res, (error) => {
    if (!error) return next();
    // Clean up any files already written to disk before Multer aborted
    const files = Array.isArray(req.files) ? req.files : [];
    removeUploadedFiles(files);
    return next(formatUploadError(error));
  });
}

export function uploadAvatarHandler(req: Request, res: Response, next: NextFunction) {
  uploadAvatar.single('avatar')(req, res, (error) => {
    if (!error) return next();
    if (req.file) removeUploadedFiles([req.file]);
    return next(formatUploadError(error));
  });
}

export function removeUploadedFiles(files?: Express.Multer.File[]) {
  if (!files) return;
  for (const file of files) {
    fs.unlink(file.path, () => undefined);
  }
}
