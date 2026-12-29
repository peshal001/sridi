import { z } from 'zod';
import dotenv from 'dotenv';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(8000),
  // Comma-separated list of allowed browser origins (e.g. http://localhost:3000,http://127.0.0.1:3000)
  CLIENT_URL: z
    .string()
    .min(1)
    .default('http://localhost:3000')
    .refine(
      (value) => {
        const origins = value.split(',').map((s) => s.trim()).filter(Boolean);
        return origins.length > 0 && origins.every((origin) => z.string().url().safeParse(origin).success);
      },
      { message: 'CLIENT_URL must contain one or more comma-separated valid URLs' },
    ),
  DATABASE_URL: z.string().min(1),
  JWT_ACCESS_SECRET: z.string().min(16),
  JWT_REFRESH_SECRET: z.string().min(16),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  PASSWORD_RESET_EXPIRES_IN: z.string().default('30m'),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  EMAIL_FROM: z.string().default('Sridi Real Estate <no-reply@sridi.example>'),
  MAX_UPLOAD_FILES: z.coerce.number().int().positive().default(10),
  MAX_UPLOAD_SIZE_MB: z.coerce.number().positive().default(5),
  UPLOAD_DIR: z.string().trim().min(1).optional(),
});

const parsed = envSchema.parse(process.env);

export const clientOrigins = Array.from(
  new Set(parsed.CLIENT_URL.split(',').map((origin) => origin.trim()).filter(Boolean)),
);

export const env = {
  ...parsed,
  // Primary public origin used for links inside emails (password reset, etc.)
  CLIENT_URL: clientOrigins[0] ?? 'http://localhost:3000',
};

export const isProduction = env.NODE_ENV === 'production';
