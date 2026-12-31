"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getBuyerStats = exports.getMyReports = exports.createReport = exports.markAllNotificationsRead = exports.markNotificationRead = exports.getNotifications = exports.markConversationRead = exports.sendMessage = exports.getConversationMessages = exports.getConversations = exports.updateInquiryStatus = exports.getInquiries = exports.createInquiry = exports.toggleFavorite = exports.getFavorites = void 0;
const client_1 = require("@prisma/client");
const prisma_1 = require("../config/prisma");
const errors_1 = require("../utils/errors");
const response_1 = require("../utils/response");
const propertyService_1 = require("../services/propertyService");
const socket_1 = require("../config/socket");
const userSummarySelect = {
    id: true,
    email: true,
    role: true,
    profile: { select: { fullName: true, phone: true, avatarUrl: true } },
};
const senderSelect = {
    id: true,
    email: true,
    role: true,
    profile: { select: { fullName: true, phone: true } },
};
const conversationPropertySelect = {
    id: true,
    title: true,
    slug: true,
    priceNpr: true,
    status: true,
    images: { take: 1, orderBy: { sortOrder: 'asc' } },
};
const conversationInclude = {
    property: { select: conversationPropertySelect },
    buyer: { select: userSummarySelect },
    seller: { select: userSummarySelect },
    inquiry: { select: { id: true, status: true, message: true, createdAt: true, updatedAt: true } },
};
exports.getFavorites = (0, errors_1.asyncHandler)(async (req, res) => {
    const [rows, approvedInquiries] = await Promise.all([
        prisma_1.prisma.favorite.findMany({ where: { userId: req.user.id, property: { deletedAt: null } }, include: { property: { include: propertyService_1.propertyInclude } }, orderBy: { createdAt: 'desc' } }),
        prisma_1.prisma.inquiry.findMany({ where: { buyerId: req.user.id, reviewedAt: { not: null }, status: { in: ['OPEN', 'RESPONDED', 'CLOSED'] } }, select: { propertyId: true } }),
    ]);
    const contactUnlocked = new Set(approvedInquiries.map((inquiry) => inquiry.propertyId));
    return (0, response_1.sendSuccess)(res, rows.map((row) => (0, propertyService_1.formatProperty)(row.property, contactUnlocked.has(row.propertyId))));
});
exports.toggleFavorite = (0, errors_1.asyncHandler)(async (req, res) => {
    const propertyId = req.params.propertyId;
    const property = await prisma_1.prisma.property.findFirst({
        where: { id: propertyId, status: { in: propertyService_1.PUBLIC_STATUSES }, deletedAt: null },
        select: { id: true },
    });
    if (!property)
        throw new errors_1.AppError('Property not found', 404);
    const key = { userId_propertyId: { userId: req.user.id, propertyId } };
    const existing = await prisma_1.prisma.favorite.findUnique({ where: key });
    if (existing) {
        await prisma_1.prisma.favorite.delete({ where: key });
        return (0, response_1.sendSuccess)(res, { isFavorite: false }, 'Removed from saved properties');
    }
    await prisma_1.prisma.favorite.create({ data: { userId: req.user.id, propertyId } });
    return (0, response_1.sendSuccess)(res, { isFavorite: true }, 'Saved to favourites', 201);
});
function isUniqueConstraintError(err) {
    return err instanceof client_1.Prisma.PrismaClientKnownRequestError && err.code === 'P2002';
}
exports.createInquiry = (0, errors_1.asyncHandler)(async (req, res) => {
    if (req.user.role !== 'BUYER') {
        throw new errors_1.AppError('Only buyers can start property inquiries', 403);
    }
    const { propertyId, message } = req.body;
    const buyerId = req.user.id;
    const property = await prisma_1.prisma.property.findFirst({
        where: { id: propertyId, status: { in: propertyService_1.PUBLIC_STATUSES }, deletedAt: null },
    });
    if (!property)
        throw new errors_1.AppError('Property not found', 404);
    if (property.sellerId === req.user.id)
        throw new errors_1.AppError('You cannot inquire about your own property', 400);
    const buyer = await prisma_1.prisma.user.findUnique({ where: { id: buyerId }, select: { email: true, profile: { select: { fullName: true } } } });
    const buyerLabel = buyer?.profile?.fullName || buyer?.email || req.user.email;
    const adminUsers = await prisma_1.prisma.user.findMany({ where: { role: 'ADMIN', isActive: true, isSuspended: false }, select: { id: true } });
    const existing = await prisma_1.prisma.inquiry.findUnique({ where: { propertyId_buyerId: { propertyId, buyerId } }, include: { conversation: true } });
    if (existing?.status === 'PENDING_REVIEW') {
        throw new errors_1.AppError('Your inquiry is waiting for administrator approval.', 409);
    }
    if (existing?.status === 'REJECTED') {
        const result = await prisma_1.prisma.$transaction(async (tx) => {
            const inquiry = await tx.inquiry.update({ where: { id: existing.id }, data: { message, status: 'PENDING_REVIEW', adminRemark: null, reviewedAt: null } });
            const notifications = await Promise.all(adminUsers.map((admin) => tx.notification.create({ data: { userId: admin.id, type: 'NEW_INQUIRY', title: 'Buyer inquiry needs review', body: `${buyerLabel} resubmitted a contact request for "${property.title}"`.slice(0, 480), link: '/pages/dashboard.html?section=inquiries' } })));
            return { inquiry, notifications };
        });
        (0, socket_1.emitInquiryUpdate)([buyerId, ...adminUsers.map((admin) => admin.id)], result.inquiry);
        result.notifications.forEach((notification) => (0, socket_1.emitNotification)(notification.userId, notification));
        return (0, response_1.sendSuccess)(res, { inquiry: result.inquiry }, 'Inquiry resubmitted for administrator approval', 200);
    }
    if (existing?.status === 'CLOSED') {
        throw new errors_1.AppError('This inquiry thread is closed. Reopen it from your messages or inquiries to continue.', 400);
    }
    if (existing) {
        const conversation = existing.conversation;
        if (!conversation)
            throw new errors_1.AppError('This approved inquiry has no conversation. Contact an administrator.', 409);
        const result = await prisma_1.prisma.$transaction(async (tx) => {
            const conv = await tx.conversation.update({ where: { id: conversation.id }, data: { lastMessageAt: new Date() } });
            const firstMessage = await tx.message.create({ data: { conversationId: conv.id, senderId: buyerId, body: message }, include: { sender: { select: senderSelect } } });
            const inquiry = await tx.inquiry.update({ where: { id: existing.id }, data: { status: 'OPEN' } });
            const notification = await tx.notification.create({ data: { userId: property.sellerId, type: 'NEW_INQUIRY', title: 'Buyer follow-up inquiry', body: `${buyerLabel} sent a message about "${property.title}"`.slice(0, 480), link: `/pages/dashboard.html?section=messages` } });
            return { inquiry, conversation: conv, firstMessage, notification };
        });
        (0, socket_1.emitNewMessage)(result.conversation.id, result.firstMessage, [buyerId, property.sellerId]);
        (0, socket_1.emitConversationUpdate)([buyerId, property.sellerId]);
        (0, socket_1.emitInquiryUpdate)([buyerId, property.sellerId], result.inquiry);
        (0, socket_1.emitNotification)(property.sellerId, result.notification);
        return (0, response_1.sendSuccess)(res, { inquiry: result.inquiry, conversation: result.conversation, firstMessage: result.firstMessage, isExisting: true }, 'Message added to your approved inquiry', 200);
    }
    const result = await prisma_1.prisma.$transaction(async (tx) => {
        const inquiry = await tx.inquiry.create({ data: { propertyId, buyerId, sellerId: property.sellerId, message, status: 'PENDING_REVIEW' } });
        const notifications = await Promise.all(adminUsers.map((admin) => tx.notification.create({ data: { userId: admin.id, type: 'NEW_INQUIRY', title: 'Buyer inquiry needs review', body: `${buyerLabel} requested contact about "${property.title}"`.slice(0, 480), link: '/pages/dashboard.html?section=inquiries' } })));
        return { inquiry, notifications };
    }).catch((error) => {
        if (isUniqueConstraintError(error))
            throw new errors_1.AppError('A contact request for this property already exists. Refresh your page to see its status.', 409);
        throw error;
    });
    (0, socket_1.emitInquiryUpdate)([buyerId, ...adminUsers.map((admin) => admin.id)], result.inquiry);
    result.notifications.forEach((notification) => (0, socket_1.emitNotification)(notification.userId, notification));
    return (0, response_1.sendSuccess)(res, { inquiry: result.inquiry }, 'Inquiry submitted for administrator approval', 201);
});
exports.getInquiries = (0, errors_1.asyncHandler)(async (req, res) => {
    const as = req.query.as === 'seller' && req.user.role !== 'BUYER' ? 'seller' : req.user.role === 'SELLER' ? 'seller' : 'buyer';
    const rows = await prisma_1.prisma.inquiry.findMany({
        where: as === 'seller' ? { sellerId: req.user.id, status: { in: ['OPEN', 'RESPONDED', 'CLOSED'] } } : { buyerId: req.user.id },
        include: {
            property: { select: { id: true, title: true, slug: true, priceNpr: true, status: true, images: { take: 1, orderBy: { sortOrder: 'asc' } } } },
            buyer: { select: { id: true, email: true, profile: { select: { fullName: true, phone: true } } } },
            seller: { select: { id: true, email: true, profile: { select: { fullName: true, phone: true } } } },
            conversation: {
                select: {
                    id: true,
                    lastMessageAt: true,
                    _count: { select: { messages: { where: { isRead: false, senderId: { not: req.user.id } } } } },
                },
            },
        },
        orderBy: { updatedAt: 'desc' },
    });
    const visibleRows = as === 'buyer' ? rows.map((row) => {
        if (['OPEN', 'RESPONDED', 'CLOSED'].includes(row.status))
            return row;
        return { ...row, seller: { ...row.seller, email: null, profile: row.seller.profile ? { ...row.seller.profile, phone: null } : null } };
    }) : rows;
    return (0, response_1.sendSuccess)(res, visibleRows);
});
exports.updateInquiryStatus = (0, errors_1.asyncHandler)(async (req, res) => {
    const inquiry = await prisma_1.prisma.inquiry.findUnique({
        where: { id: req.params.id },
        include: { conversation: { select: { id: true } }, property: { select: { title: true } } },
    });
    if (!inquiry)
        throw new errors_1.AppError('Inquiry not found', 404);
    const userId = req.user.id;
    const isBuyer = inquiry.buyerId === userId;
    const isSeller = inquiry.sellerId === userId;
    const isAdmin = req.user.role === 'ADMIN';
    if (!isBuyer && !isSeller && !isAdmin) {
        throw new errors_1.AppError('You are not a participant in this inquiry', 403);
    }
    if (['PENDING_REVIEW', 'REJECTED'].includes(inquiry.status)) {
        throw new errors_1.AppError('This contact request must be approved by an administrator before it can be reopened or changed.', 403);
    }
    const nextStatus = req.body.status;
    // Buyers may only close or reopen their own inquiry thread; RESPONDED is seller-controlled.
    if (!isSeller && !isAdmin && nextStatus !== 'OPEN' && nextStatus !== 'CLOSED') {
        throw new errors_1.AppError('Buyers can only close or reopen an inquiry', 400);
    }
    if (inquiry.status === nextStatus) {
        return (0, response_1.sendSuccess)(res, inquiry, 'Inquiry status unchanged');
    }
    const participantIds = [inquiry.buyerId, inquiry.sellerId];
    const conversationId = inquiry.conversation?.id;
    const { updated, notifications } = await prisma_1.prisma.$transaction(async (tx) => {
        const updatedInquiry = await tx.inquiry.update({
            where: { id: inquiry.id },
            data: { status: nextStatus },
            include: { conversation: { select: { id: true } } },
        });
        const createdNotifications = [];
        if (nextStatus === 'CLOSED' || (nextStatus === 'OPEN' && inquiry.status === 'CLOSED')) {
            const recipients = participantIds.filter((id) => id !== userId);
            for (const recipientId of recipients) {
                const isRecipientSeller = recipientId === inquiry.sellerId;
                const link = conversationId
                    ? `/dashboard/${isRecipientSeller ? 'seller' : 'buyer'}/messages?conversation=${conversationId}`
                    : `/dashboard/${isRecipientSeller ? 'seller' : 'buyer'}/inquiries`;
                const n = await tx.notification.create({
                    data: {
                        userId: recipientId,
                        type: 'SYSTEM',
                        title: nextStatus === 'CLOSED' ? 'Inquiry conversation closed' : 'Inquiry conversation reopened',
                        body: `"${inquiry.property.title}" conversation was ${nextStatus === 'CLOSED' ? 'closed' : 'reopened'} by ${isBuyer ? 'the buyer' : isSeller ? 'the seller' : 'an administrator'}.`.slice(0, 480),
                        link,
                    },
                });
                createdNotifications.push(n);
            }
        }
        return { updated: updatedInquiry, notifications: createdNotifications };
    });
    (0, socket_1.emitConversationUpdate)(participantIds);
    (0, socket_1.emitInquiryUpdate)(participantIds, updated);
    for (const n of notifications)
        (0, socket_1.emitNotification)(n.userId, n);
    return (0, response_1.sendSuccess)(res, updated, 'Inquiry status updated');
});
async function assertParticipant(conversationId, userId, role) {
    const conversation = await prisma_1.prisma.conversation.findUnique({
        where: { id: conversationId },
        include: conversationInclude,
    });
    if (!conversation)
        throw new errors_1.AppError('Conversation not found', 404);
    if (role !== 'ADMIN' && conversation.buyerId !== userId && conversation.sellerId !== userId) {
        throw new errors_1.AppError('You are not a participant in this conversation', 403);
    }
    return conversation;
}
exports.getConversations = (0, errors_1.asyncHandler)(async (req, res) => {
    const rows = await prisma_1.prisma.conversation.findMany({
        where: req.user.role === 'ADMIN' ? {} : { OR: [{ buyerId: req.user.id }, { sellerId: req.user.id }] },
        include: {
            ...conversationInclude,
            messages: { orderBy: { createdAt: 'desc' }, take: 1, include: { sender: { select: senderSelect } } },
            _count: {
                select: {
                    messages: {
                        where: { isRead: false, senderId: { not: req.user.id } },
                    },
                },
            },
        },
        orderBy: { lastMessageAt: 'desc' },
    });
    return (0, response_1.sendSuccess)(res, rows.map((c) => ({
        id: c.id,
        inquiryId: c.inquiryId,
        propertyId: c.propertyId,
        buyerId: c.buyerId,
        sellerId: c.sellerId,
        property: c.property,
        buyer: c.buyer,
        seller: c.seller,
        inquiry: c.inquiry,
        inquiryStatus: c.inquiry.status,
        lastMessage: c.messages[0] ?? null,
        unreadCount: c._count.messages,
        lastMessageAt: c.lastMessageAt,
        createdAt: c.createdAt,
    })));
});
exports.getConversationMessages = (0, errors_1.asyncHandler)(async (req, res) => {
    const conversation = await assertParticipant(req.params.id, req.user.id, req.user.role);
    const messages = await prisma_1.prisma.message.findMany({
        where: { conversationId: conversation.id },
        include: { sender: { select: senderSelect } },
        orderBy: { createdAt: 'asc' },
    });
    return (0, response_1.sendSuccess)(res, { conversation, messages });
});
exports.sendMessage = (0, errors_1.asyncHandler)(async (req, res) => {
    const conversation = await assertParticipant(req.params.id, req.user.id, req.user.role);
    if (conversation.inquiry.status === 'CLOSED') {
        throw new errors_1.AppError('This conversation is closed. Reopen the inquiry to send a new message.', 400);
    }
    const senderId = req.user.id;
    const senderIsSeller = senderId === conversation.sellerId;
    const senderIsBuyer = senderId === conversation.buyerId;
    const recipientId = senderIsSeller ? conversation.buyerId : conversation.sellerId;
    const senderLabel = conversation.buyer.id === senderId
        ? conversation.buyer.profile?.fullName || conversation.buyer.email
        : conversation.seller.profile?.fullName || conversation.seller.email;
    const { created, notification, updatedInquiry } = await prisma_1.prisma.$transaction(async (tx) => {
        const msg = await tx.message.create({
            data: { conversationId: conversation.id, senderId, body: req.body.body },
            include: { sender: { select: senderSelect } },
        });
        await tx.conversation.update({ where: { id: conversation.id }, data: { lastMessageAt: new Date() } });
        const nextInquiryStatus = senderIsSeller ? 'RESPONDED' : senderIsBuyer ? 'OPEN' : null;
        const inq = nextInquiryStatus
            ? await tx.inquiry.update({ where: { id: conversation.inquiryId }, data: { status: nextInquiryStatus } })
            : conversation.inquiry;
        const notif = await tx.notification.create({
            data: {
                userId: recipientId,
                type: 'NEW_MESSAGE',
                title: senderIsSeller ? 'Seller replied to your inquiry' : 'New message from buyer',
                body: `${senderLabel}: ${req.body.body}`.slice(0, 480),
                link: `/dashboard/${recipientId === conversation.sellerId ? 'seller' : 'buyer'}/messages?conversation=${conversation.id}`,
            },
        });
        return { created: msg, notification: notif, updatedInquiry: inq };
    });
    (0, socket_1.emitNewMessage)(conversation.id, created, [conversation.buyerId, conversation.sellerId]);
    (0, socket_1.emitConversationUpdate)([conversation.buyerId, conversation.sellerId]);
    (0, socket_1.emitInquiryUpdate)([conversation.buyerId, conversation.sellerId], updatedInquiry);
    (0, socket_1.emitNotification)(recipientId, notification);
    return (0, response_1.sendSuccess)(res, created, 'Message sent', 201);
});
exports.markConversationRead = (0, errors_1.asyncHandler)(async (req, res) => {
    const conversation = await assertParticipant(req.params.id, req.user.id, req.user.role);
    const result = await prisma_1.prisma.message.updateMany({
        where: { conversationId: conversation.id, senderId: { not: req.user.id }, isRead: false },
        data: { isRead: true },
    });
    // Notify BOTH participants so unread badges clear and the sender sees read receipts immediately.
    (0, socket_1.emitConversationUpdate)([conversation.buyerId, conversation.sellerId]);
    (0, socket_1.emitMessagesRead)(conversation.id, req.user.id, [conversation.buyerId, conversation.sellerId]);
    return (0, response_1.sendSuccess)(res, { conversationId: conversation.id, markedRead: result.count });
});
exports.getNotifications = (0, errors_1.asyncHandler)(async (req, res) => {
    const [rows, unread] = await Promise.all([
        prisma_1.prisma.notification.findMany({
            where: { userId: req.user.id },
            orderBy: { createdAt: 'desc' },
            take: 50,
        }),
        prisma_1.prisma.notification.count({ where: { userId: req.user.id, isRead: false } }),
    ]);
    return (0, response_1.sendSuccess)(res, { items: rows, unread });
});
exports.markNotificationRead = (0, errors_1.asyncHandler)(async (req, res) => {
    await prisma_1.prisma.notification.updateMany({ where: { id: req.params.id, userId: req.user.id }, data: { isRead: true } });
    (0, socket_1.emitNotification)(req.user.id, { type: 'SYNC' });
    return (0, response_1.sendSuccess)(res, null);
});
exports.markAllNotificationsRead = (0, errors_1.asyncHandler)(async (req, res) => {
    await prisma_1.prisma.notification.updateMany({ where: { userId: req.user.id, isRead: false }, data: { isRead: true } });
    (0, socket_1.emitNotification)(req.user.id, { type: 'SYNC' });
    return (0, response_1.sendSuccess)(res, null, 'All notifications marked as read');
});
exports.createReport = (0, errors_1.asyncHandler)(async (req, res) => {
    const property = await prisma_1.prisma.property.findFirst({
        where: { id: req.body.propertyId, status: { in: propertyService_1.PUBLIC_STATUSES }, deletedAt: null },
        select: { id: true, sellerId: true, title: true },
    });
    if (!property)
        throw new errors_1.AppError('Property not found', 404);
    if (property.sellerId === req.user.id) {
        throw new errors_1.AppError('You cannot report your own property', 400);
    }
    const reporterId = req.user.id;
    const { report, adminNotifications } = await prisma_1.prisma.$transaction(async (tx) => {
        const duplicate = await tx.propertyReport.findFirst({
            where: { propertyId: property.id, reporterId, status: 'PENDING' },
            select: { id: true },
        });
        if (duplicate) {
            throw new errors_1.AppError('You already have a pending report for this property. Administrators are reviewing it.', 409);
        }
        const createdReport = await tx.propertyReport.create({
            data: {
                propertyId: property.id,
                reporterId,
                reason: req.body.reason,
                details: req.body.details,
            },
        });
        const admins = await tx.user.findMany({
            where: { role: 'ADMIN', isActive: true, isSuspended: false, deletedAt: null },
            select: { id: true },
        });
        const reporter = await tx.user.findUnique({
            where: { id: reporterId },
            select: { email: true, profile: { select: { fullName: true } } },
        });
        const reporterName = reporter?.profile?.fullName || reporter?.email || 'A user';
        const reasonLabel = String(req.body.reason).replace(/_/g, ' ').toLowerCase();
        const notifications = [];
        for (const admin of admins) {
            const n = await tx.notification.create({
                data: {
                    userId: admin.id,
                    type: 'REPORT_RECEIVED',
                    title: 'New property report submitted',
                    body: `${reporterName} reported "${property.title}" for ${reasonLabel}`.slice(0, 480),
                    link: '/dashboard/admin/reports',
                },
            });
            notifications.push(n);
        }
        return { report: createdReport, adminNotifications: notifications };
    });
    for (const n of adminNotifications)
        (0, socket_1.emitNotification)(n.userId, n);
    return (0, response_1.sendSuccess)(res, report, 'Report submitted for administrator review', 201);
});
exports.getMyReports = (0, errors_1.asyncHandler)(async (req, res) => {
    return (0, response_1.sendSuccess)(res, await prisma_1.prisma.propertyReport.findMany({
        where: { reporterId: req.user.id },
        include: { property: { select: { id: true, title: true, slug: true } } },
        orderBy: { createdAt: 'desc' },
    }));
});
exports.getBuyerStats = (0, errors_1.asyncHandler)(async (req, res) => {
    const [favorites, inquiries, openInquiries, pendingInquiries, unreadMessages, unreadNotifications] = await Promise.all([
        prisma_1.prisma.favorite.count({ where: { userId: req.user.id } }),
        prisma_1.prisma.inquiry.count({ where: { buyerId: req.user.id } }),
        prisma_1.prisma.inquiry.count({ where: { buyerId: req.user.id, status: { in: ['OPEN', 'RESPONDED'] } } }),
        prisma_1.prisma.inquiry.count({ where: { buyerId: req.user.id, status: 'PENDING_REVIEW' } }),
        prisma_1.prisma.message.count({ where: { isRead: false, senderId: { not: req.user.id }, conversation: { buyerId: req.user.id } } }),
        prisma_1.prisma.notification.count({ where: { userId: req.user.id, isRead: false } }),
    ]);
    return (0, response_1.sendSuccess)(res, { favorites, inquiries, openInquiries, pendingInquiries, unreadMessages, unreadNotifications });
});

