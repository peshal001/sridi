"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.reviewInquiry = exports.getAllInquiries = exports.updateSettings = exports.getSettings = exports.getPublicSettings = exports.getActivityLogs = exports.reviewReport = exports.getReports = exports.deleteAmenity = exports.updateAmenity = exports.createAmenity = exports.getAmenities = exports.deleteCategory = exports.updateCategory = exports.createCategory = exports.getCategories = exports.setUserSuspension = exports.getUsers = exports.toggleFeatured = exports.reviewProperty = exports.getAllPropertiesAdmin = exports.getPendingQueue = exports.getDashboardStats = void 0;
const prisma_1 = require("../config/prisma");
const errors_1 = require("../utils/errors");
const response_1 = require("../utils/response");
const propertyService_1 = require("../services/propertyService");
const auditService_1 = require("../services/auditService");
const socket_1 = require("../config/socket");
const PUBLIC_SETTING_DEFAULTS = {
    siteName: 'Sridi Real Estate',
    contactEmail: 'info@sridi.example',
    contactPhone: '+977-9800000000',
    officeAddress: 'Lalitpur, Nepal',
    disclaimer: 'Sridi is a property discovery platform. Administrative listing approval does not verify legal ownership or replace official government land registration and transfer procedures.',
};
const PUBLIC_SETTING_KEYS = new Set([...Object.keys(PUBLIC_SETTING_DEFAULTS), 'supportHours', 'officeHours']);
exports.getDashboardStats = (0, errors_1.asyncHandler)(async (_req, res) => {
    const [totalUsers, buyers, sellers, totalListings, pending, approved, rejected, sold, totalInquiries, pendingContactRequests, openReports, recentLogs,] = await Promise.all([
        prisma_1.prisma.user.count({ where: { deletedAt: null, role: { not: 'ADMIN' } } }),
        prisma_1.prisma.user.count({ where: { role: 'BUYER', deletedAt: null } }),
        prisma_1.prisma.user.count({ where: { role: 'SELLER', deletedAt: null } }),
        prisma_1.prisma.property.count({ where: { deletedAt: null } }),
        prisma_1.prisma.property.count({ where: { status: 'PENDING', deletedAt: null } }),
        prisma_1.prisma.property.count({ where: { status: 'APPROVED', deletedAt: null } }),
        prisma_1.prisma.property.count({ where: { status: 'REJECTED', deletedAt: null } }),
        prisma_1.prisma.property.count({ where: { status: 'SOLD', deletedAt: null } }),
        prisma_1.prisma.inquiry.count(),
        prisma_1.prisma.inquiry.count({ where: { status: 'PENDING_REVIEW' } }),
        prisma_1.prisma.propertyReport.count({ where: { status: 'PENDING' } }),
        prisma_1.prisma.adminActivityLog.findMany({ orderBy: { createdAt: 'desc' }, take: 8, include: { admin: { select: { email: true, profile: { select: { fullName: true } } } } } }),
    ]);
    const byStatus = await prisma_1.prisma.property.groupBy({ by: ['status'], _count: { _all: true }, where: { deletedAt: null } });
    return (0, response_1.sendSuccess)(res, {
        totalUsers, buyers, sellers, totalListings, pending, approved, rejected, sold, totalInquiries, pendingContactRequests, openReports,
        statusBreakdown: Object.fromEntries(byStatus.map((s) => [s.status, s._count._all])),
        recentLogs,
    });
});
exports.getPendingQueue = (0, errors_1.asyncHandler)(async (req, res) => {
    const page = Math.max(1, Number(req.query.page ?? 1));
    const limit = Math.min(50, Math.max(1, Number(req.query.limit ?? 25)));
    const where = { status: 'PENDING', deletedAt: null };
    const [total, rows] = await Promise.all([
        prisma_1.prisma.property.count({ where }),
        prisma_1.prisma.property.findMany({
            where,
            include: propertyService_1.propertyInclude,
            orderBy: { createdAt: 'asc' },
            skip: (page - 1) * limit,
            take: limit,
        }),
    ]);
    return (0, response_1.sendSuccess)(res, rows.map((row) => (0, propertyService_1.formatProperty)(row, true)), undefined, 200, (0, response_1.paginationMeta)(total, page, limit));
});
exports.getAllPropertiesAdmin = (0, errors_1.asyncHandler)(async (req, res) => {
    const page = Number(req.query.page ?? 1);
    const limit = Math.min(48, Number(req.query.limit ?? 15));
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const where = {
        deletedAt: null,
        ...(status && status !== 'ALL' ? { status: status } : {}),
    };
    const [total, rows] = await Promise.all([
        prisma_1.prisma.property.count({ where }),
        prisma_1.prisma.property.findMany({ where, include: propertyService_1.propertyInclude, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
    ]);
    return (0, response_1.sendSuccess)(res, rows.map((row) => (0, propertyService_1.formatProperty)(row, true)), undefined, 200, (0, response_1.paginationMeta)(total, page, limit));
});
exports.reviewProperty = (0, errors_1.asyncHandler)(async (req, res) => {
    const { status, remarks } = req.body;
    const property = await prisma_1.prisma.property.findFirst({
        where: { id: req.params.id, deletedAt: null },
        include: { images: { take: 1 } },
    });
    if (!property)
        throw new errors_1.AppError('Property not found', 404);
    if (status === 'APPROVED' && property.images.length === 0) {
        throw new errors_1.AppError('Cannot approve a property without photographs', 400);
    }
    if (status === 'REJECTED' && !remarks?.trim()) {
        throw new errors_1.AppError('A rejection remark is required', 400);
    }
    const { result: updated, notification } = await prisma_1.prisma.$transaction(async (tx) => {
        const result = await tx.property.update({
            where: { id: property.id },
            data: { status, adminRemarks: remarks ?? null, publishedAt: status === 'APPROVED' ? new Date() : null },
            include: propertyService_1.propertyInclude,
        });
        await tx.propertyStatusHistory.create({
            data: {
                propertyId: property.id,
                changedById: req.user.id,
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
                adminId: req.user.id,
                action: status === 'APPROVED' ? 'APPROVE_PROPERTY' : 'REJECT_PROPERTY',
                entityType: 'Property',
                entityId: property.id,
                metadata: { remarks: remarks ?? null, title: property.title },
            },
        });
        return { result, notification: n };
    });
    (0, socket_1.emitNotification)(property.sellerId, notification);
    return (0, response_1.sendSuccess)(res, (0, propertyService_1.formatProperty)(updated, true), `Property ${status.toLowerCase()}`);
});
exports.toggleFeatured = (0, errors_1.asyncHandler)(async (req, res) => {
    const property = await prisma_1.prisma.property.findFirst({ where: { id: req.params.id, deletedAt: null } });
    if (!property)
        throw new errors_1.AppError('Property not found', 404);
    const isFeatured = Boolean(req.body.isFeatured);
    if (isFeatured && property.status !== 'APPROVED') {
        throw new errors_1.AppError('Only approved listings can be featured', 400);
    }
    await prisma_1.prisma.$transaction([
        prisma_1.prisma.property.update({ where: { id: property.id }, data: { isFeatured } }),
        prisma_1.prisma.adminActivityLog.create({
            data: {
                adminId: req.user.id,
                action: isFeatured ? 'FEATURE_PROPERTY' : 'UNFEATURE_PROPERTY',
                entityType: 'Property',
                entityId: property.id,
            },
        }),
    ]);
    return (0, response_1.sendSuccess)(res, { isFeatured }, isFeatured ? 'Property featured' : 'Property unfeatured');
});
exports.getUsers = (0, errors_1.asyncHandler)(async (req, res) => {
    const page = Number(req.query.page ?? 1);
    const limit = Math.min(50, Number(req.query.limit ?? 20));
    const role = typeof req.query.role === 'string' && ['ADMIN', 'SELLER', 'BUYER'].includes(req.query.role)
        ? req.query.role : undefined;
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const where = {
        deletedAt: null,
        ...(role ? { role } : {}),
        ...(q ? { OR: [{ email: { contains: q } }, { profile: { fullName: { contains: q } } }] } : {}),
    };
    const [total, users] = await Promise.all([
        prisma_1.prisma.user.count({ where }),
        prisma_1.prisma.user.findMany({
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
    return (0, response_1.sendSuccess)(res, users, undefined, 200, (0, response_1.paginationMeta)(total, page, limit));
});
exports.setUserSuspension = (0, errors_1.asyncHandler)(async (req, res) => {
    const { isSuspended, reason } = req.body;
    const user = await prisma_1.prisma.user.findFirst({ where: { id: req.params.id, deletedAt: null } });
    if (!user)
        throw new errors_1.AppError('User not found', 404);
    if (user.id === req.user.id)
        throw new errors_1.AppError('You cannot suspend your own account', 400);
    if (user.role === 'ADMIN')
        throw new errors_1.AppError('Administrator accounts cannot be suspended', 400);
    await prisma_1.prisma.$transaction(async (tx) => {
        await tx.user.update({
            where: { id: user.id },
            data: { isSuspended, suspensionReason: isSuspended ? reason ?? 'Suspended by administrator' : null },
        });
        if (isSuspended)
            await tx.refreshToken.updateMany({ where: { userId: user.id }, data: { revokedAt: new Date() } });
        await tx.adminActivityLog.create({
            data: {
                adminId: req.user.id,
                action: isSuspended ? 'SUSPEND_USER' : 'REACTIVATE_USER',
                entityType: 'User',
                entityId: user.id,
                metadata: { reason: reason ?? null },
            },
        });
    });
    return (0, response_1.sendSuccess)(res, { isSuspended }, isSuspended ? 'User suspended' : 'User reactivated');
});
exports.getCategories = (0, errors_1.asyncHandler)(async (req, res) => {
    const includeInactive = req.user?.role === 'ADMIN' && req.query.all === 'true';
    const rows = await prisma_1.prisma.propertyCategory.findMany({
        where: includeInactive ? {} : { isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
    return (0, response_1.sendSuccess)(res, rows);
});
async function uniqueCatalogSlug(model, name) {
    const base = (0, errors_1.slugify)(name).slice(0, 60) || 'item';
    for (let attempt = 0; attempt < 5; attempt += 1) {
        const candidate = attempt === 0 ? base : `${base}-${(0, errors_1.uniqueSuffix)().slice(-5)}`;
        const existing = model === 'category'
            ? await prisma_1.prisma.propertyCategory.findUnique({ where: { slug: candidate }, select: { id: true } })
            : await prisma_1.prisma.amenity.findUnique({ where: { slug: candidate }, select: { id: true } });
        if (!existing)
            return candidate;
    }
    return `${base}-${(0, errors_1.uniqueSuffix)()}`;
}
exports.createCategory = (0, errors_1.asyncHandler)(async (req, res) => {
    const slug = await uniqueCatalogSlug('category', req.body.name);
    const category = await prisma_1.prisma.propertyCategory.create({ data: { ...req.body, slug } });
    await (0, auditService_1.logAdminAction)({ adminId: req.user.id, action: 'CREATE_CATEGORY', entityType: 'PropertyCategory', entityId: category.id });
    return (0, response_1.sendSuccess)(res, category, 'Category created', 201);
});
exports.updateCategory = (0, errors_1.asyncHandler)(async (req, res) => {
    // Only apply explicitly provided fields and never mutate the category slug (URLs like /houses depend on it).
    const data = {};
    for (const key of ['name', 'type', 'description', 'icon', 'sortOrder', 'isActive']) {
        if (req.body[key] !== undefined)
            data[key] = req.body[key];
    }
    const category = await prisma_1.prisma.propertyCategory.update({ where: { id: req.params.id }, data });
    await (0, auditService_1.logAdminAction)({ adminId: req.user.id, action: 'UPDATE_CATEGORY', entityType: 'PropertyCategory', entityId: category.id });
    return (0, response_1.sendSuccess)(res, category, 'Category updated');
});
exports.deleteCategory = (0, errors_1.asyncHandler)(async (req, res) => {
    // Count all referencing properties (including soft-deleted ones) so FK constraints never cause a 500.
    const count = await prisma_1.prisma.property.count({ where: { categoryId: req.params.id } });
    if (count > 0)
        throw new errors_1.AppError('Cannot delete a category with properties (including archived listings)', 400);
    await prisma_1.prisma.propertyCategory.delete({ where: { id: req.params.id } });
    await (0, auditService_1.logAdminAction)({ adminId: req.user.id, action: 'DELETE_CATEGORY', entityType: 'PropertyCategory', entityId: req.params.id });
    return (0, response_1.sendSuccess)(res, null, 'Category deleted');
});
exports.getAmenities = (0, errors_1.asyncHandler)(async (req, res) => {
    const includeInactive = req.user?.role === 'ADMIN' && req.query.all === 'true';
    return (0, response_1.sendSuccess)(res, await prisma_1.prisma.amenity.findMany({
        where: includeInactive ? {} : { isActive: true },
        orderBy: { name: 'asc' },
    }));
});
exports.createAmenity = (0, errors_1.asyncHandler)(async (req, res) => {
    const slug = await uniqueCatalogSlug('amenity', req.body.name);
    const amenity = await prisma_1.prisma.amenity.create({ data: { ...req.body, slug } });
    await (0, auditService_1.logAdminAction)({ adminId: req.user.id, action: 'CREATE_AMENITY', entityType: 'Amenity', entityId: amenity.id });
    return (0, response_1.sendSuccess)(res, amenity, 'Amenity created', 201);
});
exports.updateAmenity = (0, errors_1.asyncHandler)(async (req, res) => {
    // Never overwrite slug or unprovided fields on partial updates.
    const data = {};
    for (const key of ['name', 'description', 'isActive']) {
        if (req.body[key] !== undefined)
            data[key] = req.body[key];
    }
    const amenity = await prisma_1.prisma.amenity.update({ where: { id: req.params.id }, data });
    await (0, auditService_1.logAdminAction)({ adminId: req.user.id, action: 'UPDATE_AMENITY', entityType: 'Amenity', entityId: amenity.id });
    return (0, response_1.sendSuccess)(res, amenity, 'Amenity updated');
});
exports.deleteAmenity = (0, errors_1.asyncHandler)(async (req, res) => {
    await prisma_1.prisma.amenity.delete({ where: { id: req.params.id } });
    await (0, auditService_1.logAdminAction)({ adminId: req.user.id, action: 'DELETE_AMENITY', entityType: 'Amenity', entityId: req.params.id });
    return (0, response_1.sendSuccess)(res, null, 'Amenity deleted');
});
exports.getReports = (0, errors_1.asyncHandler)(async (req, res) => {
    const page = Math.max(1, Number(req.query.page ?? 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 25)));
    const reportStatuses = ['PENDING', 'REVIEWED', 'DISMISSED', 'ACTION_TAKEN'];
    const requestedStatus = typeof req.query.status === 'string' ? req.query.status : 'ALL';
    const where = { status: reportStatuses.includes(requestedStatus) ? requestedStatus : undefined };
    const [total, rows] = await Promise.all([
      prisma_1.prisma.propertyReport.count({ where }),
      prisma_1.prisma.propertyReport.findMany({
        where,
        include: {
            property: { select: { id: true, title: true, slug: true, status: true } },
            reporter: { select: { id: true, email: true, profile: { select: { fullName: true } } } },
            reviewedBy: { select: { email: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);
    return (0, response_1.sendSuccess)(res, rows, undefined, 200, (0, response_1.paginationMeta)(total, page, limit));
});
exports.reviewReport = (0, errors_1.asyncHandler)(async (req, res) => {
    const report = await prisma_1.prisma.propertyReport.findUnique({
        where: { id: req.params.id },
        include: { reporter: { select: { role: true } }, property: { select: { title: true } } },
    });
    if (!report)
        throw new errors_1.AppError('Report not found', 404);
    const reporterLink = report.reporter.role === 'SELLER' ? '/dashboard/seller/settings' : '/dashboard/buyer/settings';
    const { result: updated, notification } = await prisma_1.prisma.$transaction(async (tx) => {
        const r = await tx.propertyReport.update({
            where: { id: report.id },
            data: { status: req.body.status, adminRemark: req.body.adminRemark, reviewedById: req.user.id, reviewedAt: new Date() },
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
                adminId: req.user.id,
                action: 'REVIEW_REPORT',
                entityType: 'PropertyReport',
                entityId: report.id,
                metadata: { status: req.body.status },
            },
        });
        return { result: r, notification: n };
    });
    (0, socket_1.emitNotification)(report.reporterId, notification);
    return (0, response_1.sendSuccess)(res, updated, 'Report reviewed');
});
exports.getActivityLogs = (0, errors_1.asyncHandler)(async (req, res) => {
    const page = Number(req.query.page ?? 1);
    const limit = Math.min(100, Number(req.query.limit ?? 25));
    const [total, rows] = await Promise.all([
        prisma_1.prisma.adminActivityLog.count(),
        prisma_1.prisma.adminActivityLog.findMany({
            include: { admin: { select: { email: true, profile: { select: { fullName: true } } } } },
            orderBy: { createdAt: 'desc' },
            skip: (page - 1) * limit,
            take: limit,
        }),
    ]);
    return (0, response_1.sendSuccess)(res, rows, undefined, 200, (0, response_1.paginationMeta)(total, page, limit));
});
exports.getPublicSettings = (0, errors_1.asyncHandler)(async (_req, res) => {
    const rows = await prisma_1.prisma.platformSetting.findMany({
        where: { key: { in: Array.from(PUBLIC_SETTING_KEYS) } },
    });
    const settings = { ...PUBLIC_SETTING_DEFAULTS };
    for (const row of rows) {
        if (PUBLIC_SETTING_KEYS.has(row.key) && typeof row.value === 'string') {
            settings[row.key] = row.value;
        }
    }
    return (0, response_1.sendSuccess)(res, settings);
});
exports.getSettings = (0, errors_1.asyncHandler)(async (_req, res) => {
    const rows = await prisma_1.prisma.platformSetting.findMany();
    return (0, response_1.sendSuccess)(res, Object.fromEntries(rows.map((r) => [r.key, r.value])));
});
exports.updateSettings = (0, errors_1.asyncHandler)(async (req, res) => {
    const entries = Object.entries(req.body.settings);
    await prisma_1.prisma.$transaction(entries.map(([key, value]) => prisma_1.prisma.platformSetting.upsert({
        where: { key },
        create: { key, value: value, updatedById: req.user.id },
        update: { value: value, updatedById: req.user.id },
    })));
    await (0, auditService_1.logAdminAction)({ adminId: req.user.id, action: 'UPDATE_SETTINGS', entityType: 'PlatformSetting', metadata: { keys: entries.map(([k]) => k) } });
    return (0, response_1.sendSuccess)(res, Object.fromEntries(entries), 'Settings saved');
});
exports.reviewInquiry = (0, errors_1.asyncHandler)(async (req, res) => {
    const inquiry = await prisma_1.prisma.inquiry.findUnique({
        where: { id: req.params.id },
        include: { property: { select: { id: true, title: true } }, buyer: { select: { id: true, email: true, profile: { select: { fullName: true } } } }, seller: { select: { id: true } }, conversation: true },
    });
    if (!inquiry)
        throw new errors_1.AppError('Inquiry not found', 404);
    if (inquiry.status !== 'PENDING_REVIEW')
        throw new errors_1.AppError('Only inquiries waiting for review can be approved or rejected.', 409);
    if (req.body.status === 'REJECTED' && !req.body.adminRemark?.trim())
        throw new errors_1.AppError('Add a short reason so the buyer knows what to change.', 400);
    const approved = req.body.status === 'OPEN';
    const reviewedAt = new Date();
    const result = await prisma_1.prisma.$transaction(async (tx) => {
        const updated = await tx.inquiry.update({ where: { id: inquiry.id }, data: { status: req.body.status, adminRemark: req.body.adminRemark?.trim() || null, reviewedAt } });
        let conversation = null;
        let firstMessage = null;
        const notifications = [];
        if (approved) {
            conversation = await tx.conversation.create({ data: { inquiryId: inquiry.id, propertyId: inquiry.propertyId, buyerId: inquiry.buyerId, sellerId: inquiry.sellerId } });
            firstMessage = await tx.message.create({ data: { conversationId: conversation.id, senderId: inquiry.buyerId, body: inquiry.message }, include: { sender: { select: { id: true, email: true, role: true, profile: { select: { fullName: true, phone: true } } } } } });
            await tx.conversation.update({ where: { id: conversation.id }, data: { lastMessageAt: firstMessage.createdAt } });
            notifications.push(await tx.notification.create({ data: { userId: inquiry.buyerId, type: 'SYSTEM', title: 'Your contact request was approved', body: `You can now message the seller about "${inquiry.property.title}".`, link: '/pages/dashboard.html?section=messages' } }));
            notifications.push(await tx.notification.create({ data: { userId: inquiry.sellerId, type: 'NEW_INQUIRY', title: 'A buyer inquiry is ready', body: `${inquiry.buyer.profile?.fullName || inquiry.buyer.email} asked about "${inquiry.property.title}".`, link: '/pages/dashboard.html?section=inquiries' } }));
        } else {
            notifications.push(await tx.notification.create({ data: { userId: inquiry.buyerId, type: 'SYSTEM', title: 'Your contact request needs an update', body: req.body.adminRemark.trim().slice(0, 450), link: '/pages/dashboard.html?section=inquiries' } }));
        }
        await tx.adminActivityLog.create({ data: { adminId: req.user.id, action: approved ? 'APPROVE_INQUIRY' : 'REJECT_INQUIRY', entityType: 'Inquiry', entityId: inquiry.id, metadata: { propertyTitle: inquiry.property.title, buyerId: inquiry.buyerId } } });
        return { inquiry: updated, conversation, firstMessage, notifications };
    });
    (0, socket_1.emitInquiryUpdate)([inquiry.buyerId, inquiry.sellerId], result.inquiry);
    result.notifications.forEach((notification) => (0, socket_1.emitNotification)(notification.userId, notification));
    if (result.conversation && result.firstMessage) {
        (0, socket_1.emitNewMessage)(result.conversation.id, result.firstMessage, [inquiry.buyerId, inquiry.sellerId]);
        (0, socket_1.emitConversationUpdate)([inquiry.buyerId, inquiry.sellerId]);
    }
    return (0, response_1.sendSuccess)(res, result.inquiry, approved ? 'Inquiry approved; buyer and seller can now message.' : 'Inquiry rejected and buyer notified.');
});
exports.getAllInquiries = (0, errors_1.asyncHandler)(async (req, res) => {
    const page = Math.max(1, Number(req.query.page ?? 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 25)));
    const inquiryStatuses = ['PENDING_REVIEW', 'OPEN', 'RESPONDED', 'CLOSED', 'REJECTED'];
    const requestedStatus = typeof req.query.status === 'string' ? req.query.status : 'ALL';
    const where = { status: inquiryStatuses.includes(requestedStatus) ? requestedStatus : undefined };
    const [total, rows] = await Promise.all([
      prisma_1.prisma.inquiry.count({ where }),
      prisma_1.prisma.inquiry.findMany({
        where,
        include: {
            property: { select: { id: true, title: true, slug: true } },
            buyer: { select: { id: true, email: true, profile: { select: { fullName: true } } } },
            seller: { select: { id: true, email: true, profile: { select: { fullName: true } } } },
            conversation: { select: { id: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);
    return (0, response_1.sendSuccess)(res, rows, undefined, 200, (0, response_1.paginationMeta)(total, page, limit));
});

