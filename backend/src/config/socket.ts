import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import { clientOrigins } from './env';
import { prisma } from './prisma';
import { ACCESS_COOKIE, verifyAccessToken } from '../services/tokenService';

let io: Server | null = null;

function parseCookie(header = '', name: string): string | undefined {
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return undefined;
}

export function initSocket(server: HttpServer): Server {
  io = new Server(server, {
    cors: { origin: clientOrigins, credentials: true },
  });

  io.use(async (socket: Socket, next) => {
    try {
      const token = parseCookie(socket.handshake.headers.cookie, ACCESS_COOKIE);
      if (!token) return next(new Error('Unauthorized'));
      const payload = verifyAccessToken(token);
      const user = await prisma.user.findFirst({
        where: { id: payload.sub, isActive: true, isSuspended: false, deletedAt: null },
        select: { id: true, role: true },
      });
      if (!user) return next(new Error('Unauthorized'));
      socket.data.user = user;
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.data.user as { id: string; role: string };
    // Personal room so users receive conversation-list and notification updates
    // even when they are not currently viewing a specific conversation.
    socket.join(`user:${user.id}`);

    socket.on('conversation:join', async (conversationId: unknown) => {
      try {
        if (typeof conversationId !== 'string' || !conversationId) return;
        const conversation = await prisma.conversation.findUnique({ where: { id: conversationId } });
        if (!conversation) return;
        if (user.role !== 'ADMIN' && conversation.buyerId !== user.id && conversation.sellerId !== user.id) return;
        socket.join(`conversation:${conversation.id}`);
      } catch {
        // Ignore malformed join requests.
      }
    });
    socket.on('conversation:leave', (conversationId: unknown) => {
      if (typeof conversationId === 'string' && conversationId) {
        socket.leave(`conversation:${conversationId}`);
      }
    });
  });

  return io;
}

export function emitNewMessage(conversationId: string, message: unknown, userIds: Array<string | undefined> = []) {
  if (!io) return;
  // Emit to both the open conversation room and each participant's personal user room.
  // Socket.IO deduplicates sockets present in multiple targeted rooms, so recipients get one event.
  let target = io.to(`conversation:${conversationId}`);
  for (const userId of new Set(userIds.filter((id): id is string => Boolean(id)))) {
    target = target.to(`user:${userId}`);
  }
  target.emit('message:new', message);
}

export function emitMessagesRead(conversationId: string, readerId: string, userIds: Array<string | undefined>) {
  if (!io) return;
  let target = io.to(`conversation:${conversationId}`);
  for (const userId of new Set(userIds.filter((id): id is string => Boolean(id)))) {
    target = target.to(`user:${userId}`);
  }
  target.emit('messages:read', { conversationId, readerId, readAt: new Date().toISOString() });
}

export function emitConversationUpdate(userIds: Array<string | undefined>) {
  for (const userId of new Set(userIds.filter((id): id is string => Boolean(id)))) {
    io?.to(`user:${userId}`).emit('conversation:update', { updatedAt: new Date().toISOString() });
  }
}

export function emitInquiryUpdate(userIds: Array<string | undefined>, payload?: unknown) {
  for (const userId of new Set(userIds.filter((id): id is string => Boolean(id)))) {
    io?.to(`user:${userId}`).emit('inquiry:update', payload ?? { updatedAt: new Date().toISOString() });
  }
}

export function emitNotification(userId: string | undefined, payload?: unknown) {
  if (!userId) return;
  io?.to(`user:${userId}`).emit('notification:new', payload ?? { createdAt: new Date().toISOString() });
}
