"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.uploadAvatar = exports.uploadImages = exports.UPLOAD_DIR = void 0;
exports.uploadImagesHandler = uploadImagesHandler;
exports.uploadAvatarHandler = uploadAvatarHandler;
exports.removeUploadedFiles = removeUploadedFiles;
const multer_1 = __importDefault(require("multer"));
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const crypto_1 = __importDefault(require("crypto"));
const env_1 = require("../config/env");
const errors_1 = require("../utils/errors");
exports.UPLOAD_DIR = env_1.env.UPLOAD_DIR
    ? path_1.default.resolve(env_1.env.UPLOAD_DIR)
    : path_1.default.resolve(__dirname, '../../uploads');
fs_1.default.mkdirSync(exports.UPLOAD_DIR, { recursive: true });
const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);
const ALLOWED_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif']);
const storage = multer_1.default.diskStorage({
    destination: (_req, _file, cb) => cb(null, exports.UPLOAD_DIR),
    filename: (_req, file, cb) => {
        const ext = path_1.default.extname(file.originalname).toLowerCase();
        cb(null, `${Date.now()}-${crypto_1.default.randomBytes(6).toString('hex')}${ext}`);
    },
});
const fileFilter = (_req, file, cb) => {
    const ext = path_1.default.extname(file.originalname).toLowerCase();
    if (ALLOWED_MIME.has(file.mimetype) && ALLOWED_EXT.has(ext)) {
        cb(null, true);
    }
    else {
        cb(new errors_1.AppError('Only JPEG, PNG, WebP or AVIF images are allowed', 400));
    }
};
exports.uploadImages = (0, multer_1.default)({
    storage,
    limits: { fileSize: env_1.env.MAX_UPLOAD_SIZE_MB * 1024 * 1024, files: env_1.env.MAX_UPLOAD_FILES },
    fileFilter,
});
exports.uploadAvatar = (0, multer_1.default)({
    storage,
    limits: { fileSize: env_1.env.MAX_UPLOAD_SIZE_MB * 1024 * 1024, files: 1 },
    fileFilter,
});
function formatUploadError(error) {
    if (error instanceof multer_1.default.MulterError) {
        if (error.code === 'LIMIT_FILE_SIZE') {
            return new errors_1.AppError(`Image must be smaller than ${env_1.env.MAX_UPLOAD_SIZE_MB} MB`, 413);
        }
        if (error.code === 'LIMIT_FILE_COUNT' || error.code === 'LIMIT_UNEXPECTED_FILE') {
            return new errors_1.AppError(`You can upload at most ${error.field === 'avatar' ? 1 : env_1.env.MAX_UPLOAD_FILES} image(s)`, 400);
        }
        return new errors_1.AppError(error.message, 400);
    }
    return error instanceof Error ? error : new errors_1.AppError('Image upload failed', 400);
}
function uploadImagesHandler(req, res, next) {
    exports.uploadImages.array('images', env_1.env.MAX_UPLOAD_FILES)(req, res, (error) => {
        if (!error)
            return next();
        // Clean up any files already written to disk before Multer aborted
        const files = Array.isArray(req.files) ? req.files : [];
        removeUploadedFiles(files);
        return next(formatUploadError(error));
    });
}
function uploadAvatarHandler(req, res, next) {
    exports.uploadAvatar.single('avatar')(req, res, (error) => {
        if (!error)
            return next();
        if (req.file)
            removeUploadedFiles([req.file]);
        return next(formatUploadError(error));
    });
}
function removeUploadedFiles(files) {
    if (!files)
        return;
    for (const file of files) {
        fs_1.default.unlink(file.path, () => undefined);
    }
}

