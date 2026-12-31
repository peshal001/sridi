"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.initSocket = initSocket;
exports.emitNewMessage = emitNewMessage;
exports.emitMessagesRead = emitMessagesRead;
exports.emitConversationUpdate = emitConversationUpdate;
exports.emitInquiryUpdate = emitInquiryUpdate;
exports.emitNotification = emitNotification;
const socket_io_1 = require("socket.io");
const env_1 = require("./env");
const prisma_1 = require("./prisma");
const tokenService_1 = require("../services/tokenService");
let io = null;
function parseCookie(header = '', name) {
    for (const part of header.split(';')) {
        const [key, ...rest] = part.trim().split('=');
        if (key === name)
            return decodeURIComponent(rest.join('='));
    }
    return undefined;
}
function initSocket(server) {
    io = new socket_io_1.Server(server, {
        cors: { origin: env_1.clientOrigins, credentials: true },
    });
    io.use(async (socket, next) => {
        try {
            const token = parseCookie(socket.handshake.headers.cookie, tokenService_1.ACCESS_COOKIE);
            if (!token)
                return next(new Error('Unauthorized'));
            const payload = (0, tokenService_1.verifyAccessToken)(token);
            const user = await prisma_1.prisma.user.findFirst({
                where: { id: payload.sub, isActive: true, isSuspended: false, deletedAt: null },
                select: { id: true, role: true },
            });
            if (!user)
                return next(new Error('Unauthorized'));
            socket.data.user = user;
            next();
        }
        catch {
            next(new Error('Unauthorized'));
        }
    });
    io.on('connection', (socket) => {
        const user = socket.data.user;
        // Personal room so users receive conversation-list and notification updates
        // even when they are not currently viewing a specific conversation.
        socket.join(`user:${user.id}`);
        socket.on('conversation:join', async (conversationId) => {
            try {
                if (typeof conversationId !== 'string' || !conversationId)
                    return;
                const conversation = await prisma_1.prisma.conversation.findUnique({ where: { id: conversationId } });
                if (!conversation)
                    return;
                if (user.role !== 'ADMIN' && conversation.buyerId !== user.id && conversation.sellerId !== user.id)
                    return;
                socket.join(`conversation:${conversation.id}`);
            }
            catch {
                // Ignore malformed join requests.
            }
        });
        socket.on('conversation:leave', (conversationId) => {
            if (typeof conversationId === 'string' && conversationId) {
                socket.leave(`conversation:${conversationId}`);
            }
        });
    });
    return io;
}
function emitNewMessage(conversationId, message, userIds = []) {
    if (!io)
        return;
    // Emit to both the open conversation room and each participant's personal user room.
    // Socket.IO deduplicates sockets present in multiple targeted rooms, so recipients get one event.
    let target = io.to(`conversation:${conversationId}`);
    for (const userId of new Set(userIds.filter((id) => Boolean(id)))) {
        target = target.to(`user:${userId}`);
    }
    target.emit('message:new', message);
}
function emitMessagesRead(conversationId, readerId, userIds) {
    if (!io)
        return;
    let target = io.to(`conversation:${conversationId}`);
    for (const userId of new Set(userIds.filter((id) => Boolean(id)))) {
        target = target.to(`user:${userId}`);
    }
    target.emit('messages:read', { conversationId, readerId, readAt: new Date().toISOString() });
}
function emitConversationUpdate(userIds) {
    for (const userId of new Set(userIds.filter((id) => Boolean(id)))) {
        io?.to(`user:${userId}`).emit('conversation:update', { updatedAt: new Date().toISOString() });
    }
}
function emitInquiryUpdate(userIds, payload) {
    for (const userId of new Set(userIds.filter((id) => Boolean(id)))) {
        io?.to(`user:${userId}`).emit('inquiry:update', payload ?? { updatedAt: new Date().toISOString() });
    }
}
function emitNotification(userId, payload) {
    if (!userId)
        return;
    io?.to(`user:${userId}`).emit('notification:new', payload ?? { createdAt: new Date().toISOString() });
}

