"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.settingsSchema = exports.imageOrderSchema = exports.userStatusSchema = exports.reportReviewSchema = exports.reportSchema = exports.messageSchema = exports.inquiryReviewSchema = exports.inquiryStatusSchema = exports.inquirySchema = exports.amenitySchema = exports.categorySchema = exports.featureSchema = exports.statusUpdateSchema = exports.approvalSchema = exports.propertyQuerySchema = exports.updatePropertySchema = exports.createPropertySchema = exports.propertyBaseSchema = exports.changePasswordSchema = exports.profileUpdateSchema = exports.resetPasswordSchema = exports.forgotPasswordSchema = exports.loginSchema = exports.registerSchema = void 0;
const zod_1 = require("zod");
const client_1 = require("@prisma/client");
const email = zod_1.z.string().trim().email().max(160).toLowerCase();
const password = zod_1.z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(72, 'Password must not exceed 72 characters')
    .regex(/[A-Za-z]/, 'Password must contain a letter')
    .regex(/[0-9]/, 'Password must contain a number');
const booleanish = zod_1.z.preprocess((v) => {
    if (typeof v === 'boolean')
        return v;
    if (typeof v === 'string')
        return ['true', '1', 'yes', 'on'].includes(v.toLowerCase());
    return undefined;
}, zod_1.z.boolean().optional());
const numberish = (min, max) => zod_1.z.preprocess((v) => (v === undefined || v === '' || v === null ? undefined : Number(v)), zod_1.z.number().finite().min(min ?? -Infinity).max(max ?? Infinity).optional());
const intish = (min, max) => zod_1.z.preprocess((v) => (v === undefined || v === '' || v === null ? undefined : Number(v)), zod_1.z.number().int().min(min ?? 0).max(max ?? 100000).optional());
exports.registerSchema = zod_1.z.object({
    email,
    password,
    fullName: zod_1.z.string().trim().min(2).max(120),
    role: zod_1.z.enum(['BUYER', 'SELLER']).default('BUYER'),
    phone: zod_1.z.string().trim().max(30).optional(),
});
exports.loginSchema = zod_1.z.object({ email, password: zod_1.z.string().min(1) });
exports.forgotPasswordSchema = zod_1.z.object({ email });
exports.resetPasswordSchema = zod_1.z.object({ token: zod_1.z.string().min(10), password });
exports.profileUpdateSchema = zod_1.z.object({
    fullName: zod_1.z.string().trim().min(2).max(120).optional(),
    phone: zod_1.z.string().trim().max(30).nullable().optional(),
    province: zod_1.z.string().trim().max(80).nullable().optional(),
    district: zod_1.z.string().trim().max(80).nullable().optional(),
    municipality: zod_1.z.string().trim().max(100).nullable().optional(),
    wardNumber: zod_1.z.number().int().min(1).max(100).nullable().optional(),
    address: zod_1.z.string().trim().max(255).nullable().optional(),
    bio: zod_1.z.string().trim().max(1000).nullable().optional(),
    avatarUrl: zod_1.z.string().trim().max(500).nullable().optional(),
});
exports.changePasswordSchema = zod_1.z.object({
    currentPassword: zod_1.z.string().min(1),
    newPassword: password,
});
const areaUnitEnum = zod_1.z.nativeEnum(client_1.AreaUnit);
const parseJsonIfString = (value) => {
    if (typeof value === 'string') {
        try {
            return JSON.parse(value);
        }
        catch {
            return value;
        }
    }
    return value;
};
exports.propertyBaseSchema = zod_1.z.object({
    title: zod_1.z.string().trim().min(5, 'Title must be at least 5 characters').max(180),
    description: zod_1.z.string().trim().min(20, 'Description must be at least 20 characters').max(5000),
    categoryId: zod_1.z.string().min(1, 'Category is required'),
    province: zod_1.z.string().trim().min(2).max(80),
    district: zod_1.z.string().trim().min(2).max(80),
    municipality: zod_1.z.string().trim().min(2).max(100),
    wardNumber: intish(1, 100),
    address: zod_1.z.string().trim().min(3).max(255),
    landmark: zod_1.z.string().trim().max(180).optional(),
    priceNpr: zod_1.z.coerce.number().positive('Price must be positive').max(1_000_000_000_000),
    negotiable: booleanish,
    areaValue: zod_1.z.coerce.number().positive('Area must be positive').max(1_000_000),
    areaUnit: areaUnitEnum,
    roadAccess: booleanish,
    roadWidth: numberish(0, 200),
    sellerContactName: zod_1.z.string().trim().min(2).max(120),
    sellerContactPhone: zod_1.z.string().trim().min(6).max(30),
    sellerContactEmail: zod_1.z.union([email, zod_1.z.literal('')]).optional(),
    amenityIds: zod_1.z
        .union([zod_1.z.array(zod_1.z.string()), zod_1.z.string()])
        .optional()
        .transform((val) => {
        if (Array.isArray(val))
            return val;
        if (!val)
            return [];
        try {
            const parsed = JSON.parse(val);
            return Array.isArray(parsed) ? parsed.map(String) : [];
        }
        catch {
            return val.split(',').map((s) => s.trim()).filter(Boolean);
        }
    }),
    houseDetail: zod_1.z.preprocess(parseJsonIfString, zod_1.z
        .object({
        bedrooms: intish(0, 50),
        bathrooms: intish(0, 50),
        kitchens: intish(0, 50),
        livingRooms: intish(0, 50),
        floors: intish(0, 50),
        builtUpAreaSqft: numberish(0, 1_000_000),
        parkingSpaces: intish(0, 100).default(0),
        furnishingStatus: zod_1.z.enum(['UNFURNISHED', 'SEMI_FURNISHED', 'FURNISHED']).optional(),
        waterSupply: booleanish,
        electricity: booleanish,
        drainage: booleanish,
        internet: booleanish,
        gardenOrBalcony: booleanish,
    })
        .optional()),
    landDetail: zod_1.z.preprocess(parseJsonIfString, zod_1.z
        .object({
        landShape: zod_1.z.string().trim().max(60).optional(),
        roadType: zod_1.z.enum(['BLACKTOP', 'GRAVEL', 'EARTH', 'CONCRETE']).optional(),
        waterAvailability: booleanish,
        electricityAvailability: booleanish,
        landUseCategory: zod_1.z
            .enum(['RESIDENTIAL', 'COMMERCIAL', 'AGRICULTURAL', 'MIXED_USE', 'INDUSTRIAL'])
            .optional(),
    })
        .optional()),
});
exports.createPropertySchema = exports.propertyBaseSchema;
exports.updatePropertySchema = exports.propertyBaseSchema.partial();
const queryNumber = (max = 1_000_000_000_000) => zod_1.z.preprocess((v) => (v === undefined || v === '' || v === null ? undefined : Number(v)), zod_1.z.number().finite().min(0).max(max).optional());
const queryInt = (max) => zod_1.z.preprocess((v) => (v === undefined || v === '' || v === null ? undefined : Number(v)), zod_1.z.number().int().min(0).max(max).optional());
const upperEnum = (values) => zod_1.z.preprocess((v) => (typeof v === 'string' && v.trim() ? v.trim().toUpperCase() : v), zod_1.z.enum(values).optional());
const amenitiesQueryParam = zod_1.z.preprocess((v) => {
    if (v === undefined || v === null || v === '')
        return undefined;
    const parts = [];
    const items = Array.isArray(v) ? v : [v];
    for (const item of items) {
        if (typeof item !== 'string')
            continue;
        const trimmed = item.trim();
        if (trimmed.startsWith('[')) {
            try {
                const parsed = JSON.parse(trimmed);
                if (Array.isArray(parsed)) {
                    for (const p of parsed)
                        if (typeof p === 'string' && p.trim())
                            parts.push(p.trim());
                    continue;
                }
            }
            catch {
                // Fall through to comma-separated parsing.
            }
        }
        for (const s of trimmed.split(','))
            if (s.trim())
                parts.push(s.trim());
    }
    const unique = Array.from(new Set(parts));
    return unique.length ? unique : undefined;
}, zod_1.z.array(zod_1.z.string().min(1).max(80)).max(30).optional());
exports.propertyQuerySchema = zod_1.z
    .object({
    q: zod_1.z.string().trim().max(120).optional(),
    category: zod_1.z.string().trim().max(60).optional(),
    type: zod_1.z.preprocess((v) => (typeof v === 'string' && v.trim() ? v.trim().toUpperCase() : v), zod_1.z.nativeEnum(client_1.CategoryType).optional()),
    province: zod_1.z.string().trim().max(80).optional(),
    district: zod_1.z.string().trim().max(80).optional(),
    municipality: zod_1.z.string().trim().max(100).optional(),
    status: upperEnum(['APPROVED', 'RESERVED', 'SOLD']),
    minPrice: queryNumber(),
    maxPrice: queryNumber(),
    minArea: queryNumber(),
    maxArea: queryNumber(),
    bedrooms: queryInt(50),
    bathrooms: queryInt(50),
    roadAccess: zod_1.z.enum(['true', 'false']).optional(),
    parking: zod_1.z.enum(['true', 'false']).optional(),
    furnishing: zod_1.z.enum(['UNFURNISHED', 'SEMI_FURNISHED', 'FURNISHED']).optional(),
    landUse: zod_1.z.enum(['RESIDENTIAL', 'COMMERCIAL', 'AGRICULTURAL', 'MIXED_USE', 'INDUSTRIAL']).optional(),
    roadType: zod_1.z.enum(['BLACKTOP', 'GRAVEL', 'EARTH', 'CONCRETE']).optional(),
    amenities: amenitiesQueryParam,
    listedAfter: zod_1.z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format')
        .refine((v) => {
        const [y, m, d] = v.split('-').map(Number);
        const dt = new Date(Date.UTC(y, m - 1, d));
        return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
    }, 'Enter a valid calendar date')
        .optional(),
    sort: zod_1.z
        .enum(['newest', 'oldest', 'price_asc', 'price_desc', 'area_desc', 'area_asc', 'popular'])
        .default('newest'),
    page: zod_1.z.coerce.number().int().min(1).default(1),
    limit: zod_1.z.coerce.number().int().min(1).max(48).default(12),
    featured: zod_1.z.enum(['true', 'false']).optional(),
})
    .superRefine((val, ctx) => {
    if (val.minPrice !== undefined && val.maxPrice !== undefined && val.minPrice > val.maxPrice) {
        ctx.addIssue({
            code: zod_1.z.ZodIssueCode.custom,
            path: ['maxPrice'],
            message: 'Maximum price must be greater than or equal to minimum price',
        });
    }
    if (val.minArea !== undefined && val.maxArea !== undefined && val.minArea > val.maxArea) {
        ctx.addIssue({
            code: zod_1.z.ZodIssueCode.custom,
            path: ['maxArea'],
            message: 'Maximum area must be greater than or equal to minimum area',
        });
    }
});
exports.approvalSchema = zod_1.z.object({
    status: zod_1.z.enum(['APPROVED', 'REJECTED']),
    remarks: zod_1.z.string().trim().max(1000).optional(),
});
exports.statusUpdateSchema = zod_1.z.object({
    status: zod_1.z.nativeEnum(client_1.ListingStatus),
    remarks: zod_1.z.string().trim().max(1000).optional(),
});
exports.featureSchema = zod_1.z.object({ isFeatured: zod_1.z.boolean() });
exports.categorySchema = zod_1.z.object({
    name: zod_1.z.string().trim().min(2).max(80),
    type: zod_1.z.nativeEnum(client_1.CategoryType),
    description: zod_1.z.string().trim().max(500).optional(),
    icon: zod_1.z.string().trim().max(60).optional(),
    sortOrder: zod_1.z.coerce.number().int().min(0).default(0),
    isActive: zod_1.z.boolean().default(true),
});
exports.amenitySchema = zod_1.z.object({
    name: zod_1.z.string().trim().min(2).max(80),
    description: zod_1.z.string().trim().max(255).optional(),
    isActive: zod_1.z.boolean().default(true),
});
exports.inquirySchema = zod_1.z.object({
    propertyId: zod_1.z.string().min(1),
    message: zod_1.z.string().trim().min(5, 'Message must be at least 5 characters').max(2000),
});
exports.inquiryStatusSchema = zod_1.z.object({
    status: zod_1.z.enum(['OPEN', 'RESPONDED', 'CLOSED']),
});
exports.inquiryReviewSchema = zod_1.z.object({
    status: zod_1.z.enum(['OPEN', 'REJECTED']),
    adminRemark: zod_1.z.string().trim().max(1000).optional(),
});
exports.messageSchema = zod_1.z.object({ body: zod_1.z.string().trim().min(1).max(3000) });
exports.reportSchema = zod_1.z.object({
    propertyId: zod_1.z.string().min(1),
    reason: zod_1.z.nativeEnum(client_1.ReportReason),
    details: zod_1.z.string().trim().max(2000).optional(),
});
exports.reportReviewSchema = zod_1.z.object({
    status: zod_1.z.enum(['REVIEWED', 'DISMISSED', 'ACTION_TAKEN']),
    adminRemark: zod_1.z.string().trim().max(1000).optional(),
});
exports.userStatusSchema = zod_1.z.object({
    isSuspended: zod_1.z.boolean(),
    reason: zod_1.z.string().trim().max(255).optional(),
});
exports.imageOrderSchema = zod_1.z.object({ imageIds: zod_1.z.array(zod_1.z.string().min(1)).min(1) });
const RESERVED_SETTING_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const settingKeySchema = zod_1.z
    .string()
    .regex(/^[a-zA-Z][a-zA-Z0-9_]{1,60}$/, 'Setting keys must be alphanumeric identifiers (2-61 chars)')
    .refine((key) => !RESERVED_SETTING_KEYS.has(key), 'Reserved setting key');
exports.settingsSchema = zod_1.z.object({
    settings: zod_1.z
        .record(settingKeySchema, zod_1.z.string().max(2000, 'Setting values must be strings of at most 2000 characters'))
        .refine((obj) => Object.keys(obj).length >= 1, 'Provide at least one setting to update')
        .refine((obj) => Object.keys(obj).length <= 50, 'Cannot update more than 50 settings at once')
        .superRefine((settings, ctx) => {
        const fail = (key, message) => ctx.addIssue({ code: zod_1.z.ZodIssueCode.custom, path: [key], message });
        if (settings.siteName !== undefined && (settings.siteName.trim().length < 2 || settings.siteName.length > 120)) {
            fail('siteName', 'Site name must be between 2 and 120 characters');
        }
        if (settings.contactEmail !== undefined &&
            settings.contactEmail !== '' &&
            !zod_1.z.string().email().max(160).safeParse(settings.contactEmail).success) {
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

