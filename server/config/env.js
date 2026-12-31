"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.isProduction = exports.env = exports.clientOrigins = void 0;
const zod_1 = require("zod");
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const envSchema = zod_1.z.object({
    NODE_ENV: zod_1.z.enum(['development', 'test', 'production']).default('development'),
    PORT: zod_1.z.coerce.number().default(8000),
    // Comma-separated list of allowed browser origins (e.g. http://localhost:3000,http://127.0.0.1:3000)
    CLIENT_URL: zod_1.z
        .string()
        .min(1)
        .default('http://localhost:3000')
        .refine((value) => {
        const origins = value.split(',').map((s) => s.trim()).filter(Boolean);
        return origins.length > 0 && origins.every((origin) => zod_1.z.string().url().safeParse(origin).success);
    }, { message: 'CLIENT_URL must contain one or more comma-separated valid URLs' }),
    DATABASE_URL: zod_1.z.string().min(1),
    JWT_ACCESS_SECRET: zod_1.z.string().min(16),
    JWT_REFRESH_SECRET: zod_1.z.string().min(16),
    JWT_ACCESS_EXPIRES_IN: zod_1.z.string().default('15m'),
    JWT_REFRESH_EXPIRES_IN: zod_1.z.string().default('7d'),
    PASSWORD_RESET_EXPIRES_IN: zod_1.z.string().default('30m'),
    SMTP_HOST: zod_1.z.string().optional(),
    SMTP_PORT: zod_1.z.coerce.number().optional(),
    SMTP_USER: zod_1.z.string().optional(),
    SMTP_PASS: zod_1.z.string().optional(),
    EMAIL_FROM: zod_1.z.string().default('Sridi Real Estate <no-reply@sridi.example>'),
    MAX_UPLOAD_FILES: zod_1.z.coerce.number().int().positive().default(10),
    MAX_UPLOAD_SIZE_MB: zod_1.z.coerce.number().positive().default(5),
    UPLOAD_DIR: zod_1.z.string().trim().min(1).optional(),
});
const parsed = envSchema.parse(process.env);
exports.clientOrigins = Array.from(new Set(parsed.CLIENT_URL.split(',').map((origin) => origin.trim()).filter(Boolean)));
exports.env = {
    ...parsed,
    // Primary public origin used for links inside emails (password reset, etc.)
    CLIENT_URL: exports.clientOrigins[0] ?? 'http://localhost:3000',
};
exports.isProduction = exports.env.NODE_ENV === 'production';

