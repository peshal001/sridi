import { z } from 'zod';
import { AreaUnit, CategoryType, ListingStatus, ReportReason } from '@prisma/client';

const email = z.string().trim().email().max(160).toLowerCase();
const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must not exceed 72 characters')
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/[0-9]/, 'Password must contain a number');

const booleanish = z.preprocess((v) => {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'string') return ['true', '1', 'yes', 'on'].includes(v.toLowerCase());
  return undefined;
}, z.boolean().optional());

const numberish = (min?: number, max?: number) =>
  z.preprocess(
    (v) => (v === undefined || v === '' || v === null ? undefined : Number(v)),
    z.number().finite().min(min ?? -Infinity).max(max ?? Infinity).optional(),
  );

const intish = (min?: number, max?: number) =>
  z.preprocess(
    (v) => (v === undefined || v === '' || v === null ? undefined : Number(v)),
    z.number().int().min(min ?? 0).max(max ?? 100000).optional(),
  );

export const registerSchema = z.object({
  email,
  password,
  fullName: z.string().trim().min(2).max(120),
  role: z.enum(['BUYER', 'SELLER']).default('BUYER'),
  phone: z.string().trim().max(30).optional(),
});

export const loginSchema = z.object({ email, password: z.string().min(1) });

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z.object({ token: z.string().min(10), password });

export const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(30).nullable().optional(),
  province: z.string().trim().max(80).nullable().optional(),
  district: z.string().trim().max(80).nullable().optional(),
  municipality: z.string().trim().max(100).nullable().optional(),
  wardNumber: z.number().int().min(1).max(100).nullable().optional(),
  address: z.string().trim().max(255).nullable().optional(),
  bio: z.string().trim().max(1000).nullable().optional(),
  avatarUrl: z.string().trim().max(500).nullable().optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: password,
});

const areaUnitEnum = z.nativeEnum(AreaUnit);

const parseJsonIfString = (value: unknown): unknown => {
  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }
  return value;
};

export const propertyBaseSchema = z.object({
  title: z.string().trim().min(5, 'Title must be at least 5 characters').max(180),
  description: z.string().trim().min(20, 'Description must be at least 20 characters').max(5000),
  categoryId: z.string().min(1, 'Category is required'),
  province: z.string().trim().min(2).max(80),
  district: z.string().trim().min(2).max(80),
  municipality: z.string().trim().min(2).max(100),
  wardNumber: intish(1, 100),
  address: z.string().trim().min(3).max(255),
  landmark: z.string().trim().max(180).optional(),
  priceNpr: z.coerce.number().positive('Price must be positive').max(1_000_000_000_000),
  negotiable: booleanish,
  areaValue: z.coerce.number().positive('Area must be positive').max(1_000_000),
  areaUnit: areaUnitEnum,
  roadAccess: booleanish,
  roadWidth: numberish(0, 200),
  sellerContactName: z.string().trim().min(2).max(120),
  sellerContactPhone: z.string().trim().min(6).max(30),
  sellerContactEmail: z.union([email, z.literal('')]).optional(),
  amenityIds: z
    .union([z.array(z.string()), z.string()])
    .optional()
    .transform((val) => {
      if (Array.isArray(val)) return val;
      if (!val) return [];
      try {
        const parsed = JSON.parse(val);
        return Array.isArray(parsed) ? parsed.map(String) : [];
      } catch {
        return val.split(',').map((s) => s.trim()).filter(Boolean);
      }
    }),
  houseDetail: z.preprocess(
    parseJsonIfString,
    z
    .object({
      bedrooms: intish(0, 50),
      bathrooms: intish(0, 50),
      kitchens: intish(0, 50),
      livingRooms: intish(0, 50),
      floors: intish(0, 50),
      builtUpAreaSqft: numberish(0, 1_000_000),
      parkingSpaces: intish(0, 100).default(0),
      furnishingStatus: z.enum(['UNFURNISHED', 'SEMI_FURNISHED', 'FURNISHED']).optional(),
      waterSupply: booleanish,
      electricity: booleanish,
      drainage: booleanish,
      internet: booleanish,
      gardenOrBalcony: booleanish,
    })
    .optional(),
  ),
  landDetail: z.preprocess(
    parseJsonIfString,
    z
    .object({
      landShape: z.string().trim().max(60).optional(),
      roadType: z.enum(['BLACKTOP', 'GRAVEL', 'EARTH', 'CONCRETE']).optional(),
      waterAvailability: booleanish,
      electricityAvailability: booleanish,
      landUseCategory: z
        .enum(['RESIDENTIAL', 'COMMERCIAL', 'AGRICULTURAL', 'MIXED_USE', 'INDUSTRIAL'])
        .optional(),
    })
    .optional(),
  ),
});

export const createPropertySchema = propertyBaseSchema;
export const updatePropertySchema = propertyBaseSchema.partial();

const queryNumber = (max = 1_000_000_000_000) =>
  z.preprocess(
    (v) => (v === undefined || v === '' || v === null ? undefined : Number(v)),
    z.number().finite().min(0).max(max).optional(),
  );

const queryInt = (max: number) =>
  z.preprocess(
    (v) => (v === undefined || v === '' || v === null ? undefined : Number(v)),
    z.number().int().min(0).max(max).optional(),
  );

const upperEnum = <T extends readonly [string, ...string[]]>(values: T) =>
  z.preprocess(
    (v) => (typeof v === 'string' && v.trim() ? v.trim().toUpperCase() : v),
    z.enum(values).optional(),
  );

const amenitiesQueryParam = z.preprocess(
  (v) => {
    if (v === undefined || v === null || v === '') return undefined;
    const parts: string[] = [];
    const items = Array.isArray(v) ? v : [v];
    for (const item of items) {
      if (typeof item !== 'string') continue;
      const trimmed = item.trim();
      if (trimmed.startsWith('[')) {
        try {
          const parsed = JSON.parse(trimmed);
          if (Array.isArray(parsed)) {
            for (const p of parsed) if (typeof p === 'string' && p.trim()) parts.push(p.trim());
            continue;
          }
        } catch {
          // Fall through to comma-separated parsing.
        }
      }
      for (const s of trimmed.split(',')) if (s.trim()) parts.push(s.trim());
    }
    const unique = Array.from(new Set(parts));
    return unique.length ? unique : undefined;
  },
  z.array(z.string().min(1).max(80)).max(30).optional(),
);

export const propertyQuerySchema = z
  .object({
    q: z.string().trim().max(120).optional(),
    category: z.string().trim().max(60).optional(),
    type: z.preprocess(
      (v) => (typeof v === 'string' && v.trim() ? v.trim().toUpperCase() : v),
      z.nativeEnum(CategoryType).optional(),
    ),
    province: z.string().trim().max(80).optional(),
    district: z.string().trim().max(80).optional(),
    municipality: z.string().trim().max(100).optional(),
    status: upperEnum(['APPROVED', 'RESERVED', 'SOLD']),
    minPrice: queryNumber(),
    maxPrice: queryNumber(),
    minArea: queryNumber(),
    maxArea: queryNumber(),
    bedrooms: queryInt(50),
    bathrooms: queryInt(50),
    roadAccess: z.enum(['true', 'false']).optional(),
    parking: z.enum(['true', 'false']).optional(),
    furnishing: z.enum(['UNFURNISHED', 'SEMI_FURNISHED', 'FURNISHED']).optional(),
    landUse: z.enum(['RESIDENTIAL', 'COMMERCIAL', 'AGRICULTURAL', 'MIXED_USE', 'INDUSTRIAL']).optional(),
    roadType: z.enum(['BLACKTOP', 'GRAVEL', 'EARTH', 'CONCRETE']).optional(),
    amenities: amenitiesQueryParam,
    listedAfter: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format')
      .refine((v) => {
        const [y, m, d] = v.split('-').map(Number);
        const dt = new Date(Date.UTC(y, m - 1, d));
        return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
      }, 'Enter a valid calendar date')
      .optional(),
    sort: z
      .enum(['newest', 'oldest', 'price_asc', 'price_desc', 'area_desc', 'area_asc', 'popular'])
      .default('newest'),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(48).default(12),
    featured: z.enum(['true', 'false']).optional(),
  })
  .superRefine((val, ctx) => {
    if (val.minPrice !== undefined && val.maxPrice !== undefined && val.minPrice > val.maxPrice) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['maxPrice'],
        message: 'Maximum price must be greater than or equal to minimum price',
      });
    }
    if (val.minArea !== undefined && val.maxArea !== undefined && val.minArea > val.maxArea) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['maxArea'],
        message: 'Maximum area must be greater than or equal to minimum area',
      });
    }
  });

export const approvalSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED']),
  remarks: z.string().trim().max(1000).optional(),
});

export const statusUpdateSchema = z.object({
  status: z.nativeEnum(ListingStatus),
  remarks: z.string().trim().max(1000).optional(),
});

export const featureSchema = z.object({ isFeatured: z.boolean() });

export const categorySchema = z.object({
  name: z.string().trim().min(2).max(80),
  type: z.nativeEnum(CategoryType),
  description: z.string().trim().max(500).optional(),
  icon: z.string().trim().max(60).optional(),
  sortOrder: z.coerce.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});

export const amenitySchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(255).optional(),
  isActive: z.boolean().default(true),
});

export const inquirySchema = z.object({
  propertyId: z.string().min(1),
  message: z.string().trim().min(5, 'Message must be at least 5 characters').max(2000),
});

export const inquiryStatusSchema = z.object({
  status: z.enum(['OPEN', 'RESPONDED', 'CLOSED']),
});

export const messageSchema = z.object({ body: z.string().trim().min(1).max(3000) });

export const reportSchema = z.object({
  propertyId: z.string().min(1),
  reason: z.nativeEnum(ReportReason),
  details: z.string().trim().max(2000).optional(),
});

export const reportReviewSchema = z.object({
  status: z.enum(['REVIEWED', 'DISMISSED', 'ACTION_TAKEN']),
  adminRemark: z.string().trim().max(1000).optional(),
});

export const userStatusSchema = z.object({
  isSuspended: z.boolean(),
  reason: z.string().trim().max(255).optional(),
});

export const imageOrderSchema = z.object({ imageIds: z.array(z.string().min(1)).min(1) });

const RESERVED_SETTING_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const settingKeySchema = z
  .string()
  .regex(/^[a-zA-Z][a-zA-Z0-9_]{1,60}$/, 'Setting keys must be alphanumeric identifiers (2-61 chars)')
  .refine((key) => !RESERVED_SETTING_KEYS.has(key), 'Reserved setting key');

export const settingsSchema = z.object({
  settings: z
    .record(settingKeySchema, z.string().max(2000, 'Setting values must be strings of at most 2000 characters'))
    .refine((obj) => Object.keys(obj).length >= 1, 'Provide at least one setting to update')
    .refine((obj) => Object.keys(obj).length <= 50, 'Cannot update more than 50 settings at once')
    .superRefine((settings, ctx) => {
      const fail = (key: string, message: string) =>
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: [key], message });
      if (settings.siteName !== undefined && (settings.siteName.trim().length < 2 || settings.siteName.length > 120)) {
        fail('siteName', 'Site name must be between 2 and 120 characters');
      }
      if (
        settings.contactEmail !== undefined &&
        settings.contactEmail !== '' &&
        !z.string().email().max(160).safeParse(settings.contactEmail).success
      ) {
        fail('contactEmail', 'Contact email must be a valid email address');
      }
      if (settings.contactPhone !== undefined && settings.contactPhone.length > 30) {
        fail('contactPhone', 'Contact phone must not exceed 30 characters');
      }
      if (settings.officeAddress !== undefined && settings.officeAddress.length > 255) {
        fail('officeAddress', 'Office address must not exceed 255 characters');
      }
      if (settings.disclaimer !== undefined && settings.disclaimer.trim().length < 10) {
        fail('disclaimer', 'Disclaimer must be at least 10 characters');
      }
    }),
});
