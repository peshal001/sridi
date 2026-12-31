"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getSellerStatistics = exports.deleteProperty = exports.deletePropertyImage = exports.reorderImages = exports.updateListingStatus = exports.submitProperty = exports.updateProperty = exports.createProperty = exports.getMyProperties = exports.getPropertyBySlugOrId = exports.getPublicLocations = exports.getRecentProperties = exports.getFeaturedProperties = exports.listPublicProperties = void 0;
const prisma_1 = require("../config/prisma");
const errors_1 = require("../utils/errors");
const response_1 = require("../utils/response");
const validate_1 = require("../middleware/validate");
const upload_1 = require("../middleware/upload");
const uploadService_1 = require("../services/uploadService");
const units_1 = require("../utils/units");
const locations_1 = require("../utils/locations");
const propertyService_1 = require("../services/propertyService");
exports.listPublicProperties = (0, errors_1.asyncHandler)(async (req, res) => {
    const query = (0, validate_1.getValidatedQuery)(req);
    const page = query.page ?? 1;
    const limit = query.limit ?? 12;
    const where = (0, propertyService_1.buildPropertyWhere)(query);
    const [total, rows] = await Promise.all([
        prisma_1.prisma.property.count({ where }),
        prisma_1.prisma.property.findMany({
            where,
            include: propertyService_1.propertyInclude,
            orderBy: (0, propertyService_1.buildPropertyOrder)(query.sort),
            skip: (page - 1) * limit,
            take: limit,
        }),
    ]);
    return (0, response_1.sendSuccess)(res, rows.map((row) => (0, propertyService_1.formatProperty)(row)), undefined, 200, (0, response_1.paginationMeta)(total, page, limit));
});
exports.getFeaturedProperties = (0, errors_1.asyncHandler)(async (_req, res) => {
    const rows = await prisma_1.prisma.property.findMany({
        where: { status: { in: propertyService_1.PUBLIC_STATUSES }, isFeatured: true, deletedAt: null },
        include: propertyService_1.propertyInclude,
        orderBy: { publishedAt: 'desc' },
        take: 6,
    });
    return (0, response_1.sendSuccess)(res, rows.map((row) => (0, propertyService_1.formatProperty)(row)));
});
exports.getRecentProperties = (0, errors_1.asyncHandler)(async (_req, res) => {
    const rows = await prisma_1.prisma.property.findMany({
        where: { status: { in: propertyService_1.PUBLIC_STATUSES }, deletedAt: null },
        include: propertyService_1.propertyInclude,
        orderBy: { publishedAt: 'desc' },
        take: 6,
    });
    return (0, response_1.sendSuccess)(res, rows.map((row) => (0, propertyService_1.formatProperty)(row)));
});
/** Public helper for cascading filters: provinces, districts map and matching municipality suggestions. */
exports.getPublicLocations = (0, errors_1.asyncHandler)(async (req, res) => {
    const rawProvince = typeof req.query.province === 'string' ? req.query.province : '';
    const rawDistrict = typeof req.query.district === 'string' ? req.query.district : '';
    const province = rawProvince ? (0, locations_1.normalizeProvince)(rawProvince) : null;
    const where = {
        status: { in: propertyService_1.PUBLIC_STATUSES },
        deletedAt: null,
        ...(province ? { province: { equals: province } } : {}),
        ...(rawDistrict ? { district: { in: (0, locations_1.districtMatchValues)(rawDistrict, province) } } : {}),
    };
    const rows = await prisma_1.prisma.property.findMany({
        where,
        select: { municipality: true },
    });
    const municipalities = Array.from(new Set(rows.map((r) => r.municipality.trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b));
    return (0, response_1.sendSuccess)(res, {
        provinces: [...locations_1.NEPAL_PROVINCES],
        districtsByProvince: locations_1.NEPAL_DISTRICTS,
        municipalities,
    });
});
exports.getPropertyBySlugOrId = (0, errors_1.asyncHandler)(async (req, res) => {
    const { slugOrId } = req.params;
    const property = await prisma_1.prisma.property.findFirst({
        where: { OR: [{ slug: slugOrId }, { id: slugOrId }], deletedAt: null },
        include: propertyService_1.propertyInclude,
    });
    if (!property)
        throw new errors_1.AppError('Property not found', 404);
    const isPrivileged = req.user?.role === 'ADMIN' || req.user?.id === property.sellerId;
    if (!isPrivileged && !propertyService_1.PUBLIC_STATUSES.includes(property.status)) {
        throw new errors_1.AppError('Property not found', 404);
    }
    if (req.user?.id !== property.sellerId) {
        await prisma_1.prisma.property.update({ where: { id: property.id }, data: { viewCount: { increment: 1 } } });
        property.viewCount += 1;
    }
    const buyerInquiry = req.user?.role === 'BUYER'
        ? await prisma_1.prisma.inquiry.findUnique({ where: { propertyId_buyerId: { propertyId: property.id, buyerId: req.user.id } }, select: { status: true, adminRemark: true, reviewedAt: true } })
        : null;
    const contactUnlocked = isPrivileged || (Boolean(buyerInquiry?.reviewedAt) && ['OPEN', 'RESPONDED', 'CLOSED'].includes(buyerInquiry?.status));
    const formattedProperty = (0, propertyService_1.formatProperty)(property, contactUnlocked);
    const related = await prisma_1.prisma.property.findMany({
        where: {
            id: { not: property.id },
            status: { in: propertyService_1.PUBLIC_STATUSES },
            deletedAt: null,
            OR: [{ district: property.district }, { categoryId: property.categoryId }],
        },
        include: propertyService_1.propertyInclude,
        orderBy: { publishedAt: 'desc' },
        take: 3,
    });
    return (0, response_1.sendSuccess)(res, {
        property: formattedProperty,
        related: related.map((row) => (0, propertyService_1.formatProperty)(row)),
        inquiryStatus: buyerInquiry && !buyerInquiry.reviewedAt && ['OPEN', 'RESPONDED', 'CLOSED'].includes(buyerInquiry.status) ? 'PENDING_REVIEW' : (buyerInquiry?.status || null),
        sellerContactUnlocked: contactUnlocked,
        inquiryAdminRemark: buyerInquiry?.status === 'REJECTED' ? buyerInquiry.adminRemark : null,
        isOwnListing: req.user?.id === property.sellerId,
        isAdminView: req.user?.role === 'ADMIN',
        isFavorite: req.user
            ? Boolean(await prisma_1.prisma.favorite.findUnique({ where: { userId_propertyId: { userId: req.user.id, propertyId: property.id } } }))
            : false,
    });
});
exports.getMyProperties = (0, errors_1.asyncHandler)(async (req, res) => {
    const rows = await prisma_1.prisma.property.findMany({
        where: { sellerId: req.user.id, deletedAt: null },
        include: propertyService_1.propertyInclude,
        orderBy: { createdAt: 'desc' },
    });
    return (0, response_1.sendSuccess)(res, rows.map((row) => (0, propertyService_1.formatProperty)(row, true)));
});
exports.createProperty = (0, errors_1.asyncHandler)(async (req, res) => {
    try {
        const files = req.files ?? [];
        const property = await (0, propertyService_1.createPropertyRecord)(req.user.id, req.body, files, 'DRAFT');
        return (0, response_1.sendSuccess)(res, (0, propertyService_1.formatProperty)(property, true), 'Property draft created', 201);
    }
    catch (error) {
        (0, upload_1.removeUploadedFiles)(req.files);
        throw error;
    }
});
exports.updateProperty = (0, errors_1.asyncHandler)(async (req, res) => {
    const files = req.files ?? [];
    try {
        const existing = await (0, propertyService_1.assertCanAccessProperty)(req.params.id, req.user.id, req.user.role);
        const input = req.body;
        const data = {};
        if (input.title !== undefined)
            data.title = input.title;
        if (input.description !== undefined)
            data.description = input.description;
        if (input.categoryId !== undefined && input.categoryId !== existing.categoryId) {
            const category = await prisma_1.prisma.propertyCategory.findUnique({ where: { id: input.categoryId } });
            if (!category || !category.isActive)
                throw new errors_1.AppError('Selected category is invalid or inactive', 400);
            data.category = { connect: { id: input.categoryId } };
        }
        if (input.province !== undefined || input.district !== undefined) {
            const loc = (0, locations_1.validateLocationPair)(input.province !== undefined ? input.province : existing.province, input.district !== undefined ? input.district : existing.district);
            data.province = loc.province;
            data.district = loc.district;
        }
        for (const key of ['municipality', 'address', 'landmark', 'sellerContactName', 'sellerContactPhone', 'sellerContactEmail']) {
            if (input[key] !== undefined)
                data[key] = input[key] || null;
        }
        if (input.wardNumber !== undefined)
            data.wardNumber = input.wardNumber ?? null;
        if (input.priceNpr !== undefined)
            data.priceNpr = input.priceNpr;
        if (input.negotiable !== undefined)
            data.negotiable = input.negotiable;
        if (input.roadAccess !== undefined)
            data.roadAccess = input.roadAccess;
        if (input.roadWidth !== undefined)
            data.roadWidth = input.roadWidth ?? null;
        if (input.areaUnit !== undefined || input.areaValue !== undefined) {
            const areaValue = Number(input.areaValue ?? existing.areaValue);
            const areaUnit = input.areaUnit ?? existing.areaUnit;
            data.areaValue = areaValue;
            data.areaUnit = areaUnit;
            data.areaSqft = (0, units_1.toSquareFeet)(areaValue, areaUnit);
        }
        if (input.amenityIds !== undefined) {
            const amenityIds = Array.from(new Set(input.amenityIds ?? []));
            if (amenityIds.length > 0) {
                const alreadyAttached = existing.amenities.map((a) => a.amenityId);
                const validRows = await prisma_1.prisma.amenity.findMany({
                    where: { id: { in: amenityIds }, OR: [{ isActive: true }, { id: { in: alreadyAttached } }] },
                    select: { id: true },
                });
                if (validRows.length !== amenityIds.length) {
                    throw new errors_1.AppError('One or more selected amenities are invalid or inactive', 400);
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
        const updated = await prisma_1.prisma.property.update({
            where: { id: existing.id },
            data,
            include: propertyService_1.propertyInclude,
        });
        if (updated.images.length > 0 && !updated.images.some((img) => img.isPrimary)) {
            await prisma_1.prisma.propertyImage.update({ where: { id: updated.images[0].id }, data: { isPrimary: true } });
            updated.images[0].isPrimary = true;
        }
        return (0, response_1.sendSuccess)(res, (0, propertyService_1.formatProperty)(updated, true), 'Property updated');
    }
    catch (error) {
        (0, upload_1.removeUploadedFiles)(files);
        throw error;
    }
});
exports.submitProperty = (0, errors_1.asyncHandler)(async (req, res) => {
    const existing = await (0, propertyService_1.assertCanAccessProperty)(req.params.id, req.user.id, req.user.role);
    if (!['DRAFT', 'REJECTED'].includes(existing.status)) {
        throw new errors_1.AppError('Only draft or rejected listings can be submitted for approval', 400);
    }
    if (existing.images.length === 0) {
        throw new errors_1.AppError('Add at least one photograph before submitting for approval', 400);
    }
    const property = await prisma_1.prisma.$transaction(async (tx) => {
        const updated = await tx.property.update({
            where: { id: existing.id },
            data: { status: 'PENDING', adminRemarks: null },
        });
        await tx.propertyStatusHistory.create({
            data: {
                propertyId: existing.id,
                changedById: req.user.id,
                fromStatus: existing.status,
                toStatus: 'PENDING',
                remarks: 'Submitted for administrator review',
            },
        });
        return updated;
    });
    return (0, response_1.sendSuccess)(res, { status: property.status }, 'Listing submitted for approval');
});
exports.updateListingStatus = (0, errors_1.asyncHandler)(async (req, res) => {
    const existing = await (0, propertyService_1.assertCanAccessProperty)(req.params.id, req.user.id, req.user.role);
    const target = req.body.status;
    const allowed = ['RESERVED', 'SOLD', 'DRAFT'];
    if (!allowed.includes(target))
        throw new errors_1.AppError('Sellers may only mark listings as reserved, sold or draft', 400);
    const transitions = {
        APPROVED: ['RESERVED', 'SOLD', 'DRAFT'],
        RESERVED: ['SOLD', 'DRAFT'],
        SOLD: ['DRAFT'],
    };
    if (!(transitions[existing.status] ?? []).includes(target)) {
        throw new errors_1.AppError(`Cannot change listing from ${existing.status.toLowerCase()} to ${target.toLowerCase()}`, 400);
    }
    await prisma_1.prisma.$transaction(async (tx) => {
        await tx.property.update({ where: { id: existing.id }, data: { status: target } });
        await tx.propertyStatusHistory.create({
            data: {
                propertyId: existing.id,
                changedById: req.user.id,
                fromStatus: existing.status,
                toStatus: target,
                remarks: req.body.remarks ?? `Marked as ${target.toLowerCase()} by seller`,
            },
        });
    });
    return (0, response_1.sendSuccess)(res, { status: target }, `Listing marked as ${target.toLowerCase()}`);
});
exports.reorderImages = (0, errors_1.asyncHandler)(async (req, res) => {
    const existing = await (0, propertyService_1.assertCanAccessProperty)(req.params.id, req.user.id, req.user.role);
    const ids = req.body.imageIds;
    const owned = new Set(existing.images.map((i) => i.id));
    if (ids.length !== owned.size || ids.some((id) => !owned.has(id))) {
        throw new errors_1.AppError('Image list must contain exactly the property images', 400);
    }
    await prisma_1.prisma.$transaction(ids.map((id, index) => prisma_1.prisma.propertyImage.update({
        where: { id },
        data: { sortOrder: index, isPrimary: index === 0 },
    })));
    const updated = await prisma_1.prisma.property.findUniqueOrThrow({ where: { id: existing.id }, include: propertyService_1.propertyInclude });
    return (0, response_1.sendSuccess)(res, (0, propertyService_1.formatProperty)(updated, true), 'Image order updated');
});
exports.deletePropertyImage = (0, errors_1.asyncHandler)(async (req, res) => {
    const existing = await (0, propertyService_1.assertCanAccessProperty)(req.params.id, req.user.id, req.user.role);
    const target = existing.images.find((img) => img.id === req.params.imageId);
    if (!target)
        throw new errors_1.AppError('Image not found on this listing', 404);
    const remaining = existing.images
        .filter((img) => img.id !== target.id)
        .sort((a, b) => a.sortOrder - b.sortOrder);
    const primaryId = remaining.find((img) => img.isPrimary)?.id ?? remaining[0]?.id;
    await prisma_1.prisma.$transaction([
        prisma_1.prisma.propertyImage.delete({ where: { id: target.id } }),
        ...remaining.map((img, index) => prisma_1.prisma.propertyImage.update({
            where: { id: img.id },
            data: { sortOrder: index, isPrimary: img.id === primaryId },
        })),
    ]);
    await (0, uploadService_1.unlinkUnreferencedUpload)(target.url);
    const updated = await prisma_1.prisma.property.findUniqueOrThrow({ where: { id: existing.id }, include: propertyService_1.propertyInclude });
    return (0, response_1.sendSuccess)(res, (0, propertyService_1.formatProperty)(updated, true), 'Image removed');
});
exports.deleteProperty = (0, errors_1.asyncHandler)(async (req, res) => {
    const existing = await (0, propertyService_1.assertCanAccessProperty)(req.params.id, req.user.id, req.user.role);
    await prisma_1.prisma.property.update({ where: { id: existing.id }, data: { deletedAt: new Date() } });
    return (0, response_1.sendSuccess)(res, null, 'Property deleted');
});
exports.getSellerStatistics = (0, errors_1.asyncHandler)(async (req, res) => {
    const grouped = await prisma_1.prisma.property.groupBy({
        by: ['status'],
        where: { sellerId: req.user.id, deletedAt: null },
        _count: { _all: true },
    });
    const counts = {
        DRAFT: 0, PENDING: 0, APPROVED: 0, REJECTED: 0, RESERVED: 0, SOLD: 0,
    };
    for (const g of grouped)
        counts[g.status] = g._count._all;
    const userId = req.user.id;
    const [inquiries, openInquiries, unreadMessages, unreadNotifications, totalViews] = await Promise.all([
        prisma_1.prisma.inquiry.count({ where: { sellerId: userId, status: { in: ['OPEN', 'RESPONDED', 'CLOSED'] } } }),
        prisma_1.prisma.inquiry.count({ where: { sellerId: userId, status: 'OPEN' } }),
        prisma_1.prisma.message.count({ where: { isRead: false, senderId: { not: userId }, conversation: { sellerId: userId } } }),
        prisma_1.prisma.notification.count({ where: { userId, isRead: false } }),
        prisma_1.prisma.property.aggregate({
            where: { sellerId: userId, deletedAt: null },
            _sum: { viewCount: true },
        }),
    ]);
    return (0, response_1.sendSuccess)(res, {
        ...counts,
        total: Object.values(counts).reduce((a, b) => a + b, 0),
        inquiries,
        openInquiries,
        unreadMessages,
        unreadNotifications,
        totalViews: totalViews._sum.viewCount ?? 0,
    });
});

