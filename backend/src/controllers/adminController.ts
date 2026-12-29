import { Request, Response } from 'express';
import { Role } from '@prisma/client';
import { prisma } from '../config/prisma';
import { asyncHandler, AppError, slugify, uniqueSuffix } from '../utils/errors';
import { paginationMeta, sendSuccess } from '../utils/response';
import { formatProperty, propertyInclude } from '../services/propertyService';
import { logAdminAction } from '../services/auditService';
import { emitNotification } from '../config/socket';

const PUBLIC_SETTING_DEFAULTS: Record<string, string> = {
  siteName: 'Sridi Real Estate',
  contactEmail: 'info@sridi.example',
  contactPhone: '+977-9800000000',
  officeAddress: 'Lalitpur, Nepal',
  disclaimer:
    'Sridi is a property discovery platform. Administrative listing approval does not verify legal ownership or replace official government land registration and transfer procedures.',
};
const PUBLIC_SETTING_KEYS = new Set([...Object.keys(PUBLIC_SETTING_DEFAULTS), 'supportHours', 'officeHours']);

export const getDashboardStats = asyncHandler(async (_req: Request, res: Response) => {
  const [
    totalUsers,
    buyers,
    sellers,
    totalListings,
    pending,
    approved,
    rejected,
    sold,
    totalInquiries,
    openReports,
    recentLogs,
  ] = await Promise.all([
    prisma.user.count({ where: { deletedAt: null, role: { not: 'ADMIN' } } }),
    prisma.user.count({ where: { role: 'BUYER', deletedAt: null } }),
    prisma.user.count({ where: { role: 'SELLER', deletedAt: null } }),
    prisma.property.count({ where: { deletedAt: null } }),
    prisma.property.count({ where: { status: 'PENDING', deletedAt: null } }),
    prisma.property.count({ where: { status: 'APPROVED', deletedAt: null } }),
    prisma.property.count({ where: { status: 'REJECTED', deletedAt: null } }),
    prisma.property.count({ where: { status: 'SOLD', deletedAt: null } }),
    prisma.inquiry.count(),
    prisma.propertyReport.count({ where: { status: 'PENDING' } }),
    prisma.adminActivityLog.findMany({ orderBy: { createdAt: 'desc' }, take: 8, include: { admin: { select: { email: true, profile: { select: { fullName: true } } } } } }),
  ]);
  const byStatus = await prisma.property.groupBy({ by: ['status'], _count: { _all: true }, where: { deletedAt: null } });
  return sendSuccess(res, {
    totalUsers, buyers, sellers, totalListings, pending, approved, rejected, sold, totalInquiries, openReports,
    statusBreakdown: Object.fromEntries(byStatus.map((s) => [s.status, s._count._all])),
    recentLogs,
  });
});

export const getPendingQueue = asyncHandler(async (_req: Request, res: Response) => {
  const rows = await prisma.property.findMany({
    where: { status: 'PENDING', deletedAt: null },
    include: propertyInclude,
    orderBy: { createdAt: 'asc' },
  });
  return sendSuccess(res, rows.map(formatProperty));
});

export const getAllPropertiesAdmin = asyncHandler(async (req: Request, res: Response) => {
  const page = Number(req.query.page ?? 1);
  const limit = Math.min(48, Number(req.query.limit ?? 15));
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  const where = {
    deletedAt: null,
    ...(status && status !== 'ALL' ? { status: status as any } : {}),
  };
  const [total, rows] = await Promise.all([
    prisma.property.count({ where }),
    prisma.property.findMany({ where, include: propertyInclude, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
  ]);
  return sendSuccess(res, rows.map(formatProperty), undefined, 200, paginationMeta(total, page, limit));
});

export const reviewProperty = asyncHandler(async (req: Request, res: Response) => {
  const { status, remarks } = req.body as { status: 'APPROVED' | 'REJECTED'; remarks?: string };
  const property = await prisma.property.findFirst({
    where: { id: req.params.id, deletedAt: null },
    include: { images: { take: 1 } },
  });
  if (!property) throw new AppError('Property not found', 404);
  if (status === 'APPROVED' && property.images.length === 0) {
    throw new AppError('Cannot approve a property without photographs', 400);
  }
  if (status === 'REJECTED' && !remarks?.trim()) {
    throw new AppError('A rejection remark is required', 400);
  }
  const { result: updated, notification } = await prisma.$transaction(async (tx) => {
    const result = await tx.property.update({
      where: { id: property.id },
      data: { status, adminRemarks: remarks ?? null, publishedAt: status === 'APPROVED' ? new Date() : null },
      include: propertyInclude,
    });
    await tx.propertyStatusHistory.create({
      data: {
        propertyId: property.id,
        changedById: req.user!.id,
        fromStatus: property.status,
        toStatus: status,
        remarks: remarks ?? (status === 'APPROVED' ? 'Listing approved' : 'Listing rejected'),
      },
    });
    const n = await tx.notification.create({
      data: {
        userId: property.sellerId,
        type: status === 'APPROVED' ? 'LISTING_APPROVED' : 'LISTING_REJECTED',
        title: status === 'APPROVED' ? 'Your listing is live' : 'Your listing needs changes',
        body: status === 'APPROVED'
          ? `"${property.title}" has been approved and is now visible to buyers.`
          : `"${property.title}" was rejected. ${remarks ?? ''}`.trim(),
        link: `/dashboard/seller/properties`,
      },
    });
    await tx.adminActivityLog.create({
      data: {
        adminId: req.user!.id,
        action: status === 'APPROVED' ? 'APPROVE_PROPERTY' : 'REJECT_PROPERTY',
        entityType: 'Property',
        entityId: property.id,
        metadata: { remarks: remarks ?? null, title: property.title },
      },
    });
    return { result, notification: n };
  });
  emitNotification(property.sellerId, notification);
  return sendSuccess(res, formatProperty(updated), `Property ${status.toLowerCase()}`);
});

export const toggleFeatured = asyncHandler(async (req: Request, res: Response) => {
  const property = await prisma.property.findFirst({ where: { id: req.params.id, deletedAt: null } });
  if (!property) throw new AppError('Property not found', 404);
  const isFeatured = Boolean(req.body.isFeatured);
  if (isFeatured && property.status !== 'APPROVED') {
    throw new AppError('Only approved listings can be featured', 400);
  }
  await prisma.$transaction([
    prisma.property.update({ where: { id: property.id }, data: { isFeatured } }),
    prisma.adminActivityLog.create({
      data: {
        adminId: req.user!.id,
        action: isFeatured ? 'FEATURE_PROPERTY' : 'UNFEATURE_PROPERTY',
        entityType: 'Property',
        entityId: property.id,
      },
    }),
  ]);
  return sendSuccess(res, { isFeatured }, isFeatured ? 'Property featured' : 'Property unfeatured');
});

export const getUsers = asyncHandler(async (req: Request, res: Response) => {
  const page = Number(req.query.page ?? 1);
  const limit = Math.min(50, Number(req.query.limit ?? 20));
  const role = typeof req.query.role === 'string' && ['ADMIN', 'SELLER', 'BUYER'].includes(req.query.role)
    ? (req.query.role as Role) : undefined;
  const q = typeof req.query.q === 'string' ? req.query.q : undefined;
  const where = {
    deletedAt: null,
    ...(role ? { role } : {}),
    ...(q ? { OR: [{ email: { contains: q } }, { profile: { fullName: { contains: q } } }] } : {}),
  };
  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      select: {
        id: true, email: true, role: true, isActive: true, isSuspended: true,
        suspensionReason: true, lastLoginAt: true, createdAt: true, profile: true,
        _count: { select: { properties: true, buyerInquiries: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);
  return sendSuccess(res, users, undefined, 200, paginationMeta(total, page, limit));
});

export const setUserSuspension = asyncHandler(async (req: Request, res: Response) => {
  const { isSuspended, reason } = req.body as { isSuspended: boolean; reason?: string };
  const user = await prisma.user.findFirst({ where: { id: req.params.id, deletedAt: null } });
  if (!user) throw new AppError('User not found', 404);
  if (user.id === req.user!.id) throw new AppError('You cannot suspend your own account', 400);
  if (user.role === 'ADMIN') throw new AppError('Administrator accounts cannot be suspended', 400);
  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: { isSuspended, suspensionReason: isSuspended ? reason ?? 'Suspended by administrator' : null },
    });
    if (isSuspended) await tx.refreshToken.updateMany({ where: { userId: user.id }, data: { revokedAt: new Date() } });
    await tx.adminActivityLog.create({
      data: {
        adminId: req.user!.id,
        action: isSuspended ? 'SUSPEND_USER' : 'REACTIVATE_USER',
        entityType: 'User',
        entityId: user.id,
        metadata: { reason: reason ?? null },
      },
    });
  });
  return sendSuccess(res, { isSuspended }, isSuspended ? 'User suspended' : 'User reactivated');
});

export const getCategories = asyncHandler(async (req: Request, res: Response) => {
  const includeInactive = req.user?.role === 'ADMIN' && req.query.all === 'true';
  const rows = await prisma.propertyCategory.findMany({
    where: includeInactive ? {} : { isActive: true },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
  });
  return sendSuccess(res, rows);
});

async function uniqueCatalogSlug(model: 'category' | 'amenity', name: string): Promise<string> {
  const base = slugify(name).slice(0, 60) || 'item';
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const candidate = attempt === 0 ? base : `${base}-${uniqueSuffix().slice(-5)}`;
    const existing = model === 'category'
      ? await prisma.propertyCategory.findUnique({ where: { slug: candidate }, select: { id: true } })
      : await prisma.amenity.findUnique({ where: { slug: candidate }, select: { id: true } });
    if (!existing) return candidate;
  }
  return `${base}-${uniqueSuffix()}`;
}

export const createCategory = asyncHandler(async (req: Request, res: Response) => {
  const slug = await uniqueCatalogSlug('category', req.body.name);
  const category = await prisma.propertyCategory.create({ data: { ...req.body, slug } });
  await logAdminAction({ adminId: req.user!.id, action: 'CREATE_CATEGORY', entityType: 'PropertyCategory', entityId: category.id });
  return sendSuccess(res, category, 'Category created', 201);
});

export const updateCategory = asyncHandler(async (req: Request, res: Response) => {
  // Only apply explicitly provided fields and never mutate the category slug (URLs like /houses depend on it).
  const data: Record<string, unknown> = {};
  for (const key of ['name', 'type', 'description', 'icon', 'sortOrder', 'isActive'] as const) {
    if (req.body[key] !== undefined) data[key] = req.body[key];
  }
  const category = await prisma.propertyCategory.update({ where: { id: req.params.id }, data });
  await logAdminAction({ adminId: req.user!.id, action: 'UPDATE_CATEGORY', entityType: 'PropertyCategory', entityId: category.id });
  return sendSuccess(res, category, 'Category updated');
});

export const deleteCategory = asyncHandler(async (req: Request, res: Response) => {
  // Count all referencing properties (including soft-deleted ones) so FK constraints never cause a 500.
  const count = await prisma.property.count({ where: { categoryId: req.params.id } });
  if (count > 0) throw new AppError('Cannot delete a category with properties (including archived listings)', 400);
  await prisma.propertyCategory.delete({ where: { id: req.params.id } });
  await logAdminAction({ adminId: req.user!.id, action: 'DELETE_CATEGORY', entityType: 'PropertyCategory', entityId: req.params.id });
  return sendSuccess(res, null, 'Category deleted');
});

export const getAmenities = asyncHandler(async (req: Request, res: Response) => {
  const includeInactive = req.user?.role === 'ADMIN' && req.query.all === 'true';
  return sendSuccess(res, await prisma.amenity.findMany({
    where: includeInactive ? {} : { isActive: true },
    orderBy: { name: 'asc' },
  }));
});

export const createAmenity = asyncHandler(async (req: Request, res: Response) => {
  const slug = await uniqueCatalogSlug('amenity', req.body.name);
  const amenity = await prisma.amenity.create({ data: { ...req.body, slug } });
  await logAdminAction({ adminId: req.user!.id, action: 'CREATE_AMENITY', entityType: 'Amenity', entityId: amenity.id });
  return sendSuccess(res, amenity, 'Amenity created', 201);
});

export const updateAmenity = asyncHandler(async (req: Request, res: Response) => {
  // Never overwrite slug or unprovided fields on partial updates.
  const data: Record<string, unknown> = {};
  for (const key of ['name', 'description', 'isActive'] as const) {
    if (req.body[key] !== undefined) data[key] = req.body[key];
  }
  const amenity = await prisma.amenity.update({ where: { id: req.params.id }, data });
  await logAdminAction({ adminId: req.user!.id, action: 'UPDATE_AMENITY', entityType: 'Amenity', entityId: amenity.id });
  return sendSuccess(res, amenity, 'Amenity updated');
});

export const deleteAmenity = asyncHandler(async (req: Request, res: Response) => {
  await prisma.amenity.delete({ where: { id: req.params.id } });
  await logAdminAction({ adminId: req.user!.id, action: 'DELETE_AMENITY', entityType: 'Amenity', entityId: req.params.id });
  return sendSuccess(res, null, 'Amenity deleted');
});

export const getReports = asyncHandler(async (req: Request, res: Response) => {
  const rows = await prisma.propertyReport.findMany({
    where: { status: typeof req.query.status === 'string' && req.query.status !== 'ALL' ? (req.query.status as any) : undefined },
    include: {
      property: { select: { id: true, title: true, slug: true, status: true } },
      reporter: { select: { id: true, email: true, profile: { select: { fullName: true } } } },
      reviewedBy: { select: { email: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
  return sendSuccess(res, rows);
});

export const reviewReport = asyncHandler(async (req: Request, res: Response) => {
  const report = await prisma.propertyReport.findUnique({
    where: { id: req.params.id },
    include: { reporter: { select: { role: true } }, property: { select: { title: true } } },
  });
  if (!report) throw new AppError('Report not found', 404);
  const reporterLink = report.reporter.role === 'SELLER' ? '/dashboard/seller/settings' : '/dashboard/buyer/settings';
  const { result: updated, notification } = await prisma.$transaction(async (tx) => {
    const r = await tx.propertyReport.update({
      where: { id: report.id },
      data: { status: req.body.status, adminRemark: req.body.adminRemark, reviewedById: req.user!.id, reviewedAt: new Date() },
    });
    const n = await tx.notification.create({
      data: {
        userId: report.reporterId,
        type: 'REPORT_RESOLVED',
        title: 'Your report has been reviewed',
        body: `Your report on "${report.property.title}" was marked as ${String(req.body.status).toLowerCase().replace('_', ' ')}.${req.body.adminRemark ? ` ${req.body.adminRemark}` : ''}`.slice(0, 480),
        link: reporterLink,
      },
    });
    await tx.adminActivityLog.create({
      data: {
        adminId: req.user!.id,
        action: 'REVIEW_REPORT',
        entityType: 'PropertyReport',
        entityId: report.id,
        metadata: { status: req.body.status },
      },
    });
    return { result: r, notification: n };
  });
  emitNotification(report.reporterId, notification);
  return sendSuccess(res, updated, 'Report reviewed');
});

export const getActivityLogs = asyncHandler(async (req: Request, res: Response) => {
  const page = Number(req.query.page ?? 1);
  const limit = Math.min(100, Number(req.query.limit ?? 25));
  const [total, rows] = await Promise.all([
    prisma.adminActivityLog.count(),
    prisma.adminActivityLog.findMany({
      include: { admin: { select: { email: true, profile: { select: { fullName: true } } } } },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);
  return sendSuccess(res, rows, undefined, 200, paginationMeta(total, page, limit));
});

export const getPublicSettings = asyncHandler(async (_req: Request, res: Response) => {
  const rows = await prisma.platformSetting.findMany({
    where: { key: { in: Array.from(PUBLIC_SETTING_KEYS) } },
  });
  const settings: Record<string, string> = { ...PUBLIC_SETTING_DEFAULTS };
  for (const row of rows) {
    if (PUBLIC_SETTING_KEYS.has(row.key) && typeof row.value === 'string') {
      settings[row.key] = row.value;
    }
  }
  return sendSuccess(res, settings);
});

export const getSettings = asyncHandler(async (_req: Request, res: Response) => {
  const rows = await prisma.platformSetting.findMany();
  return sendSuccess(res, Object.fromEntries(rows.map((r) => [r.key, r.value])));
});

export const updateSettings = asyncHandler(async (req: Request, res: Response) => {
  const entries = Object.entries(req.body.settings as Record<string, unknown>);
  await prisma.$transaction(
    entries.map(([key, value]) =>
      prisma.platformSetting.upsert({
        where: { key },
        create: { key, value: value as any, updatedById: req.user!.id },
        update: { value: value as any, updatedById: req.user!.id },
      }),
    ),
  );
  await logAdminAction({ adminId: req.user!.id, action: 'UPDATE_SETTINGS', entityType: 'PlatformSetting', metadata: { keys: entries.map(([k]) => k) } });
  return sendSuccess(res, Object.fromEntries(entries), 'Settings saved');
});

export const getAllInquiries = asyncHandler(async (_req: Request, res: Response) => {
  const rows = await prisma.inquiry.findMany({
    include: {
      property: { select: { id: true, title: true, slug: true } },
      buyer: { select: { id: true, email: true, profile: { select: { fullName: true } } } },
      seller: { select: { id: true, email: true, profile: { select: { fullName: true } } } },
    },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
  return sendSuccess(res, rows);
});
