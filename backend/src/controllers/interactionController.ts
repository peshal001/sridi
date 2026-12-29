import { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { asyncHandler, AppError } from '../utils/errors';
import { sendSuccess } from '../utils/response';
import { propertyInclude, PUBLIC_STATUSES, formatProperty } from '../services/propertyService';
import {
  emitConversationUpdate,
  emitInquiryUpdate,
  emitMessagesRead,
  emitNewMessage,
  emitNotification,
} from '../config/socket';

const userSummarySelect = {
  id: true,
  email: true,
  role: true,
  profile: { select: { fullName: true, phone: true, avatarUrl: true } },
} as const;

const senderSelect = {
  id: true,
  email: true,
  role: true,
  profile: { select: { fullName: true, phone: true } },
} as const;

const conversationPropertySelect = {
  id: true,
  title: true,
  slug: true,
  priceNpr: true,
  status: true,
  images: { take: 1, orderBy: { sortOrder: 'asc' as const } },
};

const conversationInclude = {
  property: { select: conversationPropertySelect },
  buyer: { select: userSummarySelect },
  seller: { select: userSummarySelect },
  inquiry: { select: { id: true, status: true, message: true, createdAt: true, updatedAt: true } },
} as const;

export const getFavorites = asyncHandler(async (req: Request, res: Response) => {
  const rows = await prisma.favorite.findMany({
    where: { userId: req.user!.id, property: { deletedAt: null } },
    include: { property: { include: propertyInclude } },
    orderBy: { createdAt: 'desc' },
  });
  return sendSuccess(res, rows.map((r) => formatProperty(r.property)));
});

export const toggleFavorite = asyncHandler(async (req: Request, res: Response) => {
  const propertyId = req.params.propertyId;
  const property = await prisma.property.findFirst({
    where: { id: propertyId, status: { in: PUBLIC_STATUSES }, deletedAt: null },
    select: { id: true },
  });
  if (!property) throw new AppError('Property not found', 404);
  const key = { userId_propertyId: { userId: req.user!.id, propertyId } };
  const existing = await prisma.favorite.findUnique({ where: key });
  if (existing) {
    await prisma.favorite.delete({ where: key });
    return sendSuccess(res, { isFavorite: false }, 'Removed from saved properties');
  }
  await prisma.favorite.create({ data: { userId: req.user!.id, propertyId } });
  return sendSuccess(res, { isFavorite: true }, 'Saved to favourites', 201);
});

function isUniqueConstraintError(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';
}

export const createInquiry = asyncHandler(async (req: Request, res: Response) => {
  if (req.user!.role !== 'BUYER') {
    throw new AppError('Only buyers can start property inquiries', 403);
  }
  const { propertyId, message } = req.body as { propertyId: string; message: string };
  const buyerId = req.user!.id;

  const property = await prisma.property.findFirst({
    where: { id: propertyId, status: { in: PUBLIC_STATUSES }, deletedAt: null },
  });
  if (!property) throw new AppError('Property not found', 404);
  if (property.sellerId === req.user!.id) throw new AppError('You cannot inquire about your own property', 400);

  const buyer = await prisma.user.findUnique({
    where: { id: buyerId },
    select: { email: true, profile: { select: { fullName: true } } },
  });
  const buyerLabel = buyer?.profile?.fullName || buyer?.email || req.user!.email;
  const sellerLink = (conversationId: string) => `/dashboard/seller/messages?conversation=${conversationId}`;

  const appendToExistingThread = async (existingId: string) => {
    const existing = await prisma.inquiry.findUnique({
      where: { id: existingId },
      include: { conversation: { select: { id: true } } },
    });
    if (!existing) throw new AppError('Inquiry not found', 404);
    if (existing.status === 'CLOSED') {
      throw new AppError('This inquiry thread is closed. Reopen it from your messages or inquiries to continue.', 400);
    }

    const outcome = await prisma.$transaction(async (tx) => {
      const conv = existing.conversation
        ? await tx.conversation.update({
            where: { id: existing.conversation.id },
            data: { lastMessageAt: new Date() },
          })
        : await tx.conversation.create({
            data: {
              inquiryId: existing.id,
              propertyId,
              buyerId,
              sellerId: property.sellerId,
              lastMessageAt: new Date(),
            },
          });

      const msg = await tx.message.create({
        data: { conversationId: conv.id, senderId: buyerId, body: message },
        include: { sender: { select: senderSelect } },
      });
      const inquiry = await tx.inquiry.update({
        where: { id: existing.id },
        data: { status: 'OPEN' },
      });
      const notification = await tx.notification.create({
        data: {
          userId: property.sellerId,
          type: 'NEW_INQUIRY',
          title: 'Buyer follow-up inquiry',
          body: `${buyerLabel} sent a message about "${property.title}"`.slice(0, 480),
          link: sellerLink(conv.id),
        },
      });
      return { inquiry, conversation: conv, message: msg, notification };
    });

    emitNewMessage(outcome.conversation.id, outcome.message, [buyerId, property.sellerId]);
    emitConversationUpdate([buyerId, property.sellerId]);
    emitInquiryUpdate([buyerId, property.sellerId], outcome.inquiry);
    emitNotification(property.sellerId, outcome.notification);

    return sendSuccess(
      res,
      {
        inquiry: outcome.inquiry,
        conversation: outcome.conversation,
        firstMessage: outcome.message,
        message: outcome.message,
        isExisting: true,
      },
      'Message added to your existing inquiry',
      200,
    );
  };

  const alreadyExisting = await prisma.inquiry.findUnique({
    where: { propertyId_buyerId: { propertyId, buyerId } },
    select: { id: true },
  });
  if (alreadyExisting) return appendToExistingThread(alreadyExisting.id);

  try {
    const result = await prisma.$transaction(async (tx) => {
      const inquiry = await tx.inquiry.create({
        data: { propertyId, buyerId, sellerId: property.sellerId, message },
      });
      const conversation = await tx.conversation.create({
        data: { inquiryId: inquiry.id, propertyId, buyerId, sellerId: property.sellerId },
      });
      const firstMessage = await tx.message.create({
        data: { conversationId: conversation.id, senderId: buyerId, body: message },
        include: { sender: { select: senderSelect } },
      });
      await tx.conversation.update({ where: { id: conversation.id }, data: { lastMessageAt: new Date() } });
      const notification = await tx.notification.create({
        data: {
          userId: property.sellerId,
          type: 'NEW_INQUIRY',
          title: 'New buyer inquiry',
          body: `${buyerLabel} inquired about "${property.title}"`.slice(0, 480),
          link: sellerLink(conversation.id),
        },
      });
      return { inquiry, conversation, firstMessage, message: firstMessage, isExisting: false, notification };
    });

    emitNewMessage(result.conversation.id, result.firstMessage, [buyerId, property.sellerId]);
    emitConversationUpdate([buyerId, property.sellerId]);
    emitInquiryUpdate([buyerId, property.sellerId], result.inquiry);
    emitNotification(property.sellerId, result.notification);

    const { notification: _notification, ...payload } = result;
    return sendSuccess(res, payload, 'Inquiry sent to the seller', 201);
  } catch (error) {
    // Concurrent double-submit hit the (propertyId, buyerId) unique constraint: append to the winning thread.
    if (isUniqueConstraintError(error)) {
      const winner = await prisma.inquiry.findUnique({
        where: { propertyId_buyerId: { propertyId, buyerId } },
        select: { id: true },
      });
      if (winner) return appendToExistingThread(winner.id);
    }
    throw error;
  }
});

export const getInquiries = asyncHandler(async (req: Request, res: Response) => {
  const as = req.query.as === 'seller' && req.user!.role !== 'BUYER' ? 'seller' : req.user!.role === 'SELLER' ? 'seller' : 'buyer';
  const rows = await prisma.inquiry.findMany({
    where: as === 'seller' ? { sellerId: req.user!.id } : { buyerId: req.user!.id },
    include: {
      property: { select: { id: true, title: true, slug: true, priceNpr: true, status: true, images: { take: 1, orderBy: { sortOrder: 'asc' } } } },
      buyer: { select: { id: true, email: true, profile: { select: { fullName: true, phone: true } } } },
      seller: { select: { id: true, email: true, profile: { select: { fullName: true, phone: true } } } },
      conversation: {
        select: {
          id: true,
          lastMessageAt: true,
          _count: { select: { messages: { where: { isRead: false, senderId: { not: req.user!.id } } } } },
        },
      },
    },
    orderBy: { updatedAt: 'desc' },
  });
  return sendSuccess(res, rows);
});

export const updateInquiryStatus = asyncHandler(async (req: Request, res: Response) => {
  const inquiry = await prisma.inquiry.findUnique({
    where: { id: req.params.id },
    include: { conversation: { select: { id: true } }, property: { select: { title: true } } },
  });
  if (!inquiry) throw new AppError('Inquiry not found', 404);

  const userId = req.user!.id;
  const isBuyer = inquiry.buyerId === userId;
  const isSeller = inquiry.sellerId === userId;
  const isAdmin = req.user!.role === 'ADMIN';
  if (!isBuyer && !isSeller && !isAdmin) {
    throw new AppError('You are not a participant in this inquiry', 403);
  }

  const nextStatus = req.body.status as 'OPEN' | 'RESPONDED' | 'CLOSED';
  // Buyers may only close or reopen their own inquiry thread; RESPONDED is seller-controlled.
  if (!isSeller && !isAdmin && nextStatus !== 'OPEN' && nextStatus !== 'CLOSED') {
    throw new AppError('Buyers can only close or reopen an inquiry', 400);
  }

  if (inquiry.status === nextStatus) {
    return sendSuccess(res, inquiry, 'Inquiry status unchanged');
  }

  const participantIds = [inquiry.buyerId, inquiry.sellerId];
  const conversationId = inquiry.conversation?.id;

  const { updated, notifications } = await prisma.$transaction(async (tx) => {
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

  emitConversationUpdate(participantIds);
  emitInquiryUpdate(participantIds, updated);
  for (const n of notifications) emitNotification(n.userId, n);

  return sendSuccess(res, updated, 'Inquiry status updated');
});

async function assertParticipant(conversationId: string, userId: string, role: string) {
  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
    include: conversationInclude,
  });
  if (!conversation) throw new AppError('Conversation not found', 404);
  if (role !== 'ADMIN' && conversation.buyerId !== userId && conversation.sellerId !== userId) {
    throw new AppError('You are not a participant in this conversation', 403);
  }
  return conversation;
}

export const getConversations = asyncHandler(async (req: Request, res: Response) => {
  const rows = await prisma.conversation.findMany({
    where: req.user!.role === 'ADMIN' ? {} : { OR: [{ buyerId: req.user!.id }, { sellerId: req.user!.id }] },
    include: {
      ...conversationInclude,
      messages: { orderBy: { createdAt: 'desc' }, take: 1, include: { sender: { select: senderSelect } } },
      _count: {
        select: {
          messages: {
            where: { isRead: false, senderId: { not: req.user!.id } },
          },
        },
      },
    },
    orderBy: { lastMessageAt: 'desc' },
  });
  return sendSuccess(
    res,
    rows.map((c) => ({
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
    })),
  );
});

export const getConversationMessages = asyncHandler(async (req: Request, res: Response) => {
  const conversation = await assertParticipant(req.params.id, req.user!.id, req.user!.role);
  const messages = await prisma.message.findMany({
    where: { conversationId: conversation.id },
    include: { sender: { select: senderSelect } },
    orderBy: { createdAt: 'asc' },
  });
  return sendSuccess(res, { conversation, messages });
});

export const sendMessage = asyncHandler(async (req: Request, res: Response) => {
  const conversation = await assertParticipant(req.params.id, req.user!.id, req.user!.role);
  if (conversation.inquiry.status === 'CLOSED') {
    throw new AppError('This conversation is closed. Reopen the inquiry to send a new message.', 400);
  }

  const senderId = req.user!.id;
  const senderIsSeller = senderId === conversation.sellerId;
  const senderIsBuyer = senderId === conversation.buyerId;
  const recipientId = senderIsSeller ? conversation.buyerId : conversation.sellerId;
  const senderLabel = conversation.buyer.id === senderId
    ? conversation.buyer.profile?.fullName || conversation.buyer.email
    : conversation.seller.profile?.fullName || conversation.seller.email;

  const { created, notification, updatedInquiry } = await prisma.$transaction(async (tx) => {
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

  emitNewMessage(conversation.id, created, [conversation.buyerId, conversation.sellerId]);
  emitConversationUpdate([conversation.buyerId, conversation.sellerId]);
  emitInquiryUpdate([conversation.buyerId, conversation.sellerId], updatedInquiry);
  emitNotification(recipientId, notification);
  return sendSuccess(res, created, 'Message sent', 201);
});

export const markConversationRead = asyncHandler(async (req: Request, res: Response) => {
  const conversation = await assertParticipant(req.params.id, req.user!.id, req.user!.role);
  const result = await prisma.message.updateMany({
    where: { conversationId: conversation.id, senderId: { not: req.user!.id }, isRead: false },
    data: { isRead: true },
  });
  // Notify BOTH participants so unread badges clear and the sender sees read receipts immediately.
  emitConversationUpdate([conversation.buyerId, conversation.sellerId]);
  emitMessagesRead(conversation.id, req.user!.id, [conversation.buyerId, conversation.sellerId]);
  return sendSuccess(res, { conversationId: conversation.id, markedRead: result.count });
});

export const getNotifications = asyncHandler(async (req: Request, res: Response) => {
  const [rows, unread] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
    }),
    prisma.notification.count({ where: { userId: req.user!.id, isRead: false } }),
  ]);
  return sendSuccess(res, { items: rows, unread });
});

export const markNotificationRead = asyncHandler(async (req: Request, res: Response) => {
  await prisma.notification.updateMany({ where: { id: req.params.id, userId: req.user!.id }, data: { isRead: true } });
  emitNotification(req.user!.id, { type: 'SYNC' });
  return sendSuccess(res, null);
});

export const markAllNotificationsRead = asyncHandler(async (req: Request, res: Response) => {
  await prisma.notification.updateMany({ where: { userId: req.user!.id, isRead: false }, data: { isRead: true } });
  emitNotification(req.user!.id, { type: 'SYNC' });
  return sendSuccess(res, null, 'All notifications marked as read');
});

export const createReport = asyncHandler(async (req: Request, res: Response) => {
  const property = await prisma.property.findFirst({
    where: { id: req.body.propertyId, status: { in: PUBLIC_STATUSES }, deletedAt: null },
    select: { id: true, sellerId: true, title: true },
  });
  if (!property) throw new AppError('Property not found', 404);
  if (property.sellerId === req.user!.id) {
    throw new AppError('You cannot report your own property', 400);
  }

  const reporterId = req.user!.id;
  const { report, adminNotifications } = await prisma.$transaction(async (tx) => {
    const duplicate = await tx.propertyReport.findFirst({
      where: { propertyId: property.id, reporterId, status: 'PENDING' },
      select: { id: true },
    });
    if (duplicate) {
      throw new AppError('You already have a pending report for this property. Administrators are reviewing it.', 409);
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

  for (const n of adminNotifications) emitNotification(n.userId, n);

  return sendSuccess(res, report, 'Report submitted for administrator review', 201);
});

export const getMyReports = asyncHandler(async (req: Request, res: Response) => {
  return sendSuccess(res, await prisma.propertyReport.findMany({
    where: { reporterId: req.user!.id },
    include: { property: { select: { id: true, title: true, slug: true } } },
    orderBy: { createdAt: 'desc' },
  }));
});

export const getBuyerStats = asyncHandler(async (req: Request, res: Response) => {
  const [favorites, inquiries, openInquiries, unreadMessages, unreadNotifications] = await Promise.all([
    prisma.favorite.count({ where: { userId: req.user!.id } }),
    prisma.inquiry.count({ where: { buyerId: req.user!.id } }),
    prisma.inquiry.count({ where: { buyerId: req.user!.id, status: { in: ['OPEN', 'RESPONDED'] } } }),
    prisma.message.count({ where: { isRead: false, senderId: { not: req.user!.id }, conversation: { buyerId: req.user!.id } } }),
    prisma.notification.count({ where: { userId: req.user!.id, isRead: false } }),
  ]);
  return sendSuccess(res, { favorites, inquiries, openInquiries, unreadMessages, unreadNotifications });
});
