import { Request, Response } from 'express';
import { ListingStatus, Prisma, Role } from '@prisma/client';
import { prisma } from '../config/prisma';
import { asyncHandler, AppError } from '../utils/errors';
import { paginationMeta, sendSuccess } from '../utils/response';
import { getValidatedQuery } from '../middleware/validate';
import { removeUploadedFiles } from '../middleware/upload';
import { unlinkUnreferencedUpload } from '../services/uploadService';
import { toSquareFeet } from '../utils/units';
import { districtMatchValues, NEPAL_DISTRICTS, NEPAL_PROVINCES, normalizeProvince, validateLocationPair } from '../utils/locations';
import {
  PUBLIC_STATUSES,
  assertCanAccessProperty,
  buildPropertyOrder,
  buildPropertyWhere,
  createPropertyRecord,
  formatProperty,
  propertyInclude,
  PropertyQueryInput,
} from '../services/propertyService';

export const listPublicProperties = asyncHandler(async (req: Request, res: Response) => {
  const query = getValidatedQuery<PropertyQueryInput>(req);
  const page = query.page ?? 1;
  const limit = query.limit ?? 12;
  const where = buildPropertyWhere(query);
  const [total, rows] = await Promise.all([
    prisma.property.count({ where }),
    prisma.property.findMany({
      where,
      include: propertyInclude,
      orderBy: buildPropertyOrder(query.sort),
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);
  return sendSuccess(
    res,
    rows.map(formatProperty),
    undefined,
    200,
    paginationMeta(total, page, limit),
  );
});

export const getFeaturedProperties = asyncHandler(async (_req: Request, res: Response) => {
  const rows = await prisma.property.findMany({
    where: { status: { in: PUBLIC_STATUSES }, isFeatured: true, deletedAt: null },
    include: propertyInclude,
    orderBy: { publishedAt: 'desc' },
    take: 6,
  });
  return sendSuccess(res, rows.map(formatProperty));
});

export const getRecentProperties = asyncHandler(async (_req: Request, res: Response) => {
  const rows = await prisma.property.findMany({
    where: { status: { in: PUBLIC_STATUSES }, deletedAt: null },
    include: propertyInclude,
    orderBy: { publishedAt: 'desc' },
    take: 6,
  });
  return sendSuccess(res, rows.map(formatProperty));
});

/** Public helper for cascading filters: provinces, districts map and matching municipality suggestions. */
export const getPublicLocations = asyncHandler(async (req: Request, res: Response) => {
  const rawProvince = typeof req.query.province === 'string' ? req.query.province : '';
  const rawDistrict = typeof req.query.district === 'string' ? req.query.district : '';
  const province = rawProvince ? normalizeProvince(rawProvince) : null;
  const where: Prisma.PropertyWhereInput = {
    status: { in: PUBLIC_STATUSES },
    deletedAt: null,
    ...(province ? { province: { equals: province } } : {}),
    ...(rawDistrict ? { district: { in: districtMatchValues(rawDistrict, province) } } : {}),
  };
  const rows = await prisma.property.findMany({
    where,
    select: { municipality: true },
  });
  const municipalities = Array.from(
    new Set(rows.map((r) => r.municipality.trim()).filter(Boolean)),
  ).sort((a, b) => a.localeCompare(b));
  return sendSuccess(res, {
    provinces: [...NEPAL_PROVINCES],
    districtsByProvince: NEPAL_DISTRICTS,
    municipalities,
  });
});

export const getPropertyBySlugOrId = asyncHandler(async (req: Request, res: Response) => {
  const { slugOrId } = req.params;
  const property = await prisma.property.findFirst({
    where: { OR: [{ slug: slugOrId }, { id: slugOrId }], deletedAt: null },
    include: propertyInclude,
  });
  if (!property) throw new AppError('Property not found', 404);
  const isPrivileged = req.user?.role === 'ADMIN' || req.user?.id === property.sellerId;
  if (!isPrivileged && !PUBLIC_STATUSES.includes(property.status)) {
    throw new AppError('Property not found', 404);
  }
  if (req.user?.id !== property.sellerId) {
    await prisma.property.update({ where: { id: property.id }, data: { viewCount: { increment: 1 } } });
    property.viewCount += 1;
  }
  const related = await prisma.property.findMany({
    where: {
      id: { not: property.id },
      status: { in: PUBLIC_STATUSES },
      deletedAt: null,
      OR: [{ district: property.district }, { categoryId: property.categoryId }],
    },
    include: propertyInclude,
    orderBy: { publishedAt: 'desc' },
    take: 3,
  });
  return sendSuccess(res, {
    property: formatProperty(property),
    related: related.map(formatProperty),
    isFavorite: req.user
      ? Boolean(await prisma.favorite.findUnique({ where: { userId_propertyId: { userId: req.user.id, propertyId: property.id } } }))
      : false,
  });
});

export const getMyProperties = asyncHandler(async (req: Request, res: Response) => {
  const rows = await prisma.property.findMany({
    where: { sellerId: req.user!.id, deletedAt: null },
    include: propertyInclude,
    orderBy: { createdAt: 'desc' },
  });
  return sendSuccess(res, rows.map(formatProperty));
});

export const createProperty = asyncHandler(async (req: Request, res: Response) => {
  try {
    const files = (req.files as Express.Multer.File[]) ?? [];
    const property = await createPropertyRecord(req.user!.id, req.body, files, 'DRAFT');
    return sendSuccess(res, formatProperty(property), 'Property draft created', 201);
  } catch (error) {
    removeUploadedFiles(req.files as Express.Multer.File[]);
    throw error;
  }
});

export const updateProperty = asyncHandler(async (req: Request, res: Response) => {
  const files = (req.files as Express.Multer.File[]) ?? [];
  try {
    const existing = await assertCanAccessProperty(req.params.id, req.user!.id, req.user!.role);
    const input = req.body;
    const data: Prisma.PropertyUpdateInput = {};
    if (input.title !== undefined) data.title = input.title;
    if (input.description !== undefined) data.description = input.description;
    if (input.categoryId !== undefined && input.categoryId !== existing.categoryId) {
      const category = await prisma.propertyCategory.findUnique({ where: { id: input.categoryId } });
      if (!category || !category.isActive) throw new AppError('Selected category is invalid or inactive', 400);
      data.category = { connect: { id: input.categoryId } };
    }
    if (input.province !== undefined || input.district !== undefined) {
      const loc = validateLocationPair(
        input.province !== undefined ? input.province : existing.province,
        input.district !== undefined ? input.district : existing.district,
      );
      data.province = loc.province;
      data.district = loc.district;
    }
    for (const key of ['municipality', 'address', 'landmark', 'sellerContactName', 'sellerContactPhone', 'sellerContactEmail'] as const) {
      if (input[key] !== undefined) (data as any)[key] = input[key] || null;
    }
    if (input.wardNumber !== undefined) data.wardNumber = input.wardNumber ?? null;
    if (input.priceNpr !== undefined) data.priceNpr = input.priceNpr;
    if (input.negotiable !== undefined) data.negotiable = input.negotiable;
    if (input.roadAccess !== undefined) data.roadAccess = input.roadAccess;
    if (input.roadWidth !== undefined) data.roadWidth = input.roadWidth ?? null;
    if (input.areaUnit !== undefined || input.areaValue !== undefined) {
      const areaValue = Number(input.areaValue ?? existing.areaValue);
      const areaUnit = input.areaUnit ?? existing.areaUnit;
      data.areaValue = areaValue;
      data.areaUnit = areaUnit;
      data.areaSqft = toSquareFeet(areaValue, areaUnit);
    }
    if (input.amenityIds !== undefined) {
      const amenityIds = Array.from(new Set<string>(input.amenityIds ?? []));
      if (amenityIds.length > 0) {
        const alreadyAttached = existing.amenities.map((a: { amenityId: string }) => a.amenityId);
        const validRows = await prisma.amenity.findMany({
          where: { id: { in: amenityIds }, OR: [{ isActive: true }, { id: { in: alreadyAttached } }] },
          select: { id: true },
        });
        if (validRows.length !== amenityIds.length) {
          throw new AppError('One or more selected amenities are invalid or inactive', 400);
        }
      }
      data.amenities = {
        deleteMany: {},
        create: amenityIds.map((amenityId) => ({ amenityId })),
      };
    }
    if (files.length) {
      data.images = {
        create: files.map((f, index) => ({
          url: `/uploads/${f.filename}`,
          sortOrder: existing.images.length + index,
          isPrimary: existing.images.length === 0 && index === 0,
          altText: input.title ?? existing.title,
        })),
      };
    }
    if (input.houseDetail) {
      data.houseDetail = { upsert: { create: input.houseDetail, update: input.houseDetail } };
    }
    if (input.landDetail) {
      data.landDetail = { upsert: { create: input.landDetail, update: input.landDetail } };
    }
    const updated = await prisma.property.update({
      where: { id: existing.id },
      data,
      include: propertyInclude,
    });
    if (updated.images.length > 0 && !updated.images.some((img: { isPrimary: boolean }) => img.isPrimary)) {
      await prisma.propertyImage.update({ where: { id: updated.images[0].id }, data: { isPrimary: true } });
      updated.images[0].isPrimary = true;
    }
    return sendSuccess(res, formatProperty(updated), 'Property updated');
  } catch (error) {
    removeUploadedFiles(files);
    throw error;
  }
});

export const submitProperty = asyncHandler(async (req: Request, res: Response) => {
  const existing = await assertCanAccessProperty(req.params.id, req.user!.id, req.user!.role);
  if (!['DRAFT', 'REJECTED'].includes(existing.status)) {
    throw new AppError('Only draft or rejected listings can be submitted for approval', 400);
  }
  if (existing.images.length === 0) {
    throw new AppError('Add at least one photograph before submitting for approval', 400);
  }
  const property = await prisma.$transaction(async (tx) => {
    const updated = await tx.property.update({
      where: { id: existing.id },
      data: { status: 'PENDING', adminRemarks: null },
    });
    await tx.propertyStatusHistory.create({
      data: {
        propertyId: existing.id,
        changedById: req.user!.id,
        fromStatus: existing.status,
        toStatus: 'PENDING',
        remarks: 'Submitted for administrator review',
      },
    });
    return updated;
  });
  return sendSuccess(res, { status: property.status }, 'Listing submitted for approval');
});

export const updateListingStatus = asyncHandler(async (req: Request, res: Response) => {
  const existing = await assertCanAccessProperty(req.params.id, req.user!.id, req.user!.role);
  const target = req.body.status as ListingStatus;
  const allowed: ListingStatus[] = ['RESERVED', 'SOLD', 'DRAFT'];
  if (!allowed.includes(target)) throw new AppError('Sellers may only mark listings as reserved, sold or draft', 400);
  const transitions: Partial<Record<ListingStatus, ListingStatus[]>> = {
    APPROVED: ['RESERVED', 'SOLD', 'DRAFT'],
    RESERVED: ['SOLD', 'DRAFT'],
    SOLD: ['DRAFT'],
  };
  if (!(transitions[existing.status] ?? []).includes(target)) {
    throw new AppError(`Cannot change listing from ${existing.status.toLowerCase()} to ${target.toLowerCase()}`, 400);
  }
  await prisma.$transaction(async (tx) => {
    await tx.property.update({ where: { id: existing.id }, data: { status: target } });
    await tx.propertyStatusHistory.create({
      data: {
        propertyId: existing.id,
        changedById: req.user!.id,
        fromStatus: existing.status,
        toStatus: target,
        remarks: req.body.remarks ?? `Marked as ${target.toLowerCase()} by seller`,
      },
    });
  });
  return sendSuccess(res, { status: target }, `Listing marked as ${target.toLowerCase()}`);
});

export const reorderImages = asyncHandler(async (req: Request, res: Response) => {
  const existing = await assertCanAccessProperty(req.params.id, req.user!.id, req.user!.role);
  const ids: string[] = req.body.imageIds;
  const owned = new Set(existing.images.map((i) => i.id));
  if (ids.length !== owned.size || ids.some((id) => !owned.has(id))) {
    throw new AppError('Image list must contain exactly the property images', 400);
  }
  await prisma.$transaction(
    ids.map((id, index) =>
      prisma.propertyImage.update({
        where: { id },
        data: { sortOrder: index, isPrimary: index === 0 },
      }),
    ),
  );
  const updated = await prisma.property.findUniqueOrThrow({ where: { id: existing.id }, include: propertyInclude });
  return sendSuccess(res, formatProperty(updated), 'Image order updated');
});

export const deletePropertyImage = asyncHandler(async (req: Request, res: Response) => {
  const existing = await assertCanAccessProperty(req.params.id, req.user!.id, req.user!.role);
  const target = existing.images.find((img: { id: string }) => img.id === req.params.imageId);
  if (!target) throw new AppError('Image not found on this listing', 404);

  const remaining = existing.images
    .filter((img: { id: string }) => img.id !== target.id)
    .sort((a: { sortOrder: number }, b: { sortOrder: number }) => a.sortOrder - b.sortOrder);
  const primaryId = remaining.find((img: { isPrimary: boolean }) => img.isPrimary)?.id ?? remaining[0]?.id;

  await prisma.$transaction([
    prisma.propertyImage.delete({ where: { id: target.id } }),
    ...remaining.map((img: { id: string }, index: number) =>
      prisma.propertyImage.update({
        where: { id: img.id },
        data: { sortOrder: index, isPrimary: img.id === primaryId },
      }),
    ),
  ]);

  await unlinkUnreferencedUpload(target.url);

  const updated = await prisma.property.findUniqueOrThrow({ where: { id: existing.id }, include: propertyInclude });
  return sendSuccess(res, formatProperty(updated), 'Image removed');
});

export const deleteProperty = asyncHandler(async (req: Request, res: Response) => {
  const existing = await assertCanAccessProperty(req.params.id, req.user!.id, req.user!.role);
  await prisma.property.update({ where: { id: existing.id }, data: { deletedAt: new Date() } });
  return sendSuccess(res, null, 'Property deleted');
});

export const getSellerStatistics = asyncHandler(async (req: Request, res: Response) => {
  const grouped = await prisma.property.groupBy({
    by: ['status'],
    where: { sellerId: req.user!.id, deletedAt: null },
    _count: { _all: true },
  });
  const counts: Record<string, number> = {
    DRAFT: 0, PENDING: 0, APPROVED: 0, REJECTED: 0, RESERVED: 0, SOLD: 0,
  };
  for (const g of grouped) counts[g.status] = g._count._all;
  const userId = req.user!.id;
  const [inquiries, openInquiries, unreadMessages, unreadNotifications, totalViews] = await Promise.all([
    prisma.inquiry.count({ where: { sellerId: userId } }),
    prisma.inquiry.count({ where: { sellerId: userId, status: 'OPEN' } }),
    prisma.message.count({ where: { isRead: false, senderId: { not: userId }, conversation: { sellerId: userId } } }),
    prisma.notification.count({ where: { userId, isRead: false } }),
    prisma.property.aggregate({
      where: { sellerId: userId, deletedAt: null },
      _sum: { viewCount: true },
    }),
  ]);
  return sendSuccess(res, {
    ...counts,
    total: Object.values(counts).reduce((a, b) => a + b, 0),
    inquiries,
    openInquiries,
    unreadMessages,
    unreadNotifications,
    totalViews: totalViews._sum.viewCount ?? 0,
  });
});
