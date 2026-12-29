import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import type { Express } from 'express';
import type { Server as HttpServer } from 'http';
import { PrismaClient } from '@prisma/client';
import type { Server as SocketIOServer } from 'socket.io';

// socket.io-client is installed in the frontend workspace; load it without adding a backend dependency.
const requireFromFrontend = createRequire(path.resolve(__dirname, '../../frontend/package.json'));
interface TestSocket {
  on: (ev: string, cb: (...args: any[]) => void) => void;
  once: (ev: string, cb: (p: any) => void) => void;
  emit: (ev: string, ...args: any[]) => void;
  disconnect: () => void;
  close: () => void;
}

const { io: createClient } = requireFromFrontend('socket.io-client') as {
  io: (url: string, opts: Record<string, unknown>) => TestSocket;
};

const prisma = new PrismaClient();

function onceEvent<T = any>(socket: { once: (ev: string, cb: (p: T) => void) => void }, event: string, timeoutMs = 6000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out waiting for socket event "${event}"`)), timeoutMs);
    socket.once(event, (payload: T) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('Socket.IO realtime messaging & notification delivery', () => {
  let app: Express;
  let httpServer: HttpServer;
  let ioServer: SocketIOServer;
  let baseUrl = '';
  let categoryId = '';
  let propertyId = '';
  let sellerId = '';
  let buyerId = '';

  const sockets: Array<{ disconnect: () => void; close: () => void }> = [];

  async function loginCookies(email: string, password: string): Promise<string> {
    const res = await request(app).post('/api/v1/auth/login').send({ email, password });
    expect(res.status).toBe(200);
    const setCookie = res.headers['set-cookie'] as unknown as string[];
    return setCookie.map((c) => c.split(';')[0]).join('; ');
  }

  function connect(cookie?: string): TestSocket {
    const socket = createClient(baseUrl, {
      transports: ['websocket'],
      forceNew: true,
      reconnection: false,
      extraHeaders: {
        ...(cookie ? { Cookie: cookie } : {}),
        Origin: 'http://localhost:3000',
      },
    });
    sockets.push(socket);
    return socket;
  }

  function connectAuthenticated(cookie: string) {
    const socket = connect(cookie);
    return onceEvent(socket, 'connect').then(() => socket);
  }

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    if (!process.env.DATABASE_URL?.includes('sridi_test')) {
      throw new Error(`Unsafe DATABASE_URL for socket tests: ${process.env.DATABASE_URL}`);
    }
    ({ app } = await import('../src/app'));
    const { initSocket } = await import('../src/config/socket');
    httpServer = http.createServer(app);
    ioServer = initSocket(httpServer);
    await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', () => resolve()));
    const addr = httpServer.address();
    if (!addr || typeof addr === 'string') throw new Error('Failed to bind test HTTP server');
    baseUrl = `http://127.0.0.1:${addr.port}`;

    // Clean isolated tables
    await prisma.$executeRawUnsafe('SET FOREIGN_KEY_CHECKS = 0');
    const tables = [
      'PropertyStatusHistory', 'AdminActivityLog', 'PlatformSetting', 'PropertyReport', 'Notification',
      'Message', 'Conversation', 'Inquiry', 'Favorite', 'PropertyAmenity', 'PropertyImage',
      'HouseDetail', 'LandDetail', 'Property', 'Amenity', 'PropertyCategory',
      'PasswordResetToken', 'RefreshToken', 'UserProfile', 'User',
    ];
    for (const t of tables) await prisma.$executeRawUnsafe(`TRUNCATE TABLE \`${t}\``);
    await prisma.$executeRawUnsafe('SET FOREIGN_KEY_CHECKS = 1');

    const cat = await prisma.propertyCategory.create({ data: { name: 'House', slug: 'house', type: 'HOUSE' } });
    categoryId = cat.id;

    const [adminHash, sellerHash, buyerHash] = await Promise.all([
      bcrypt.hash('Admin@123', 10),
      bcrypt.hash('Seller@123', 10),
      bcrypt.hash('Buyer@123', 10),
    ]);
    const admin = await prisma.user.create({
      data: { email: 'admin@sridi.test', passwordHash: adminHash, role: 'ADMIN', profile: { create: { fullName: 'RT Admin' } } },
    });
    const seller = await prisma.user.create({
      data: { email: 'seller@sridi.test', passwordHash: sellerHash, role: 'SELLER', profile: { create: { fullName: 'RT Seller', phone: '9800000002' } } },
    });
    sellerId = seller.id;
    const buyer = await prisma.user.create({
      data: { email: 'buyer@sridi.test', passwordHash: buyerHash, role: 'BUYER', profile: { create: { fullName: 'RT Buyer', phone: '9800000003' } } },
    });
    buyerId = buyer.id;

    const prop = await prisma.property.create({
      data: {
        title: 'Realtime Test Villa',
        slug: 'realtime-test-villa',
        description: 'Listing used for Socket.IO realtime tests.',
        categoryId: cat.id,
        sellerId: seller.id,
        province: 'Bagmati', district: 'Lalitpur', municipality: 'Lalitpur', address: 'Jawalakhel',
        priceNpr: 15000000, areaValue: 3, areaUnit: 'AANA', areaSqft: 3 * 342.25,
        sellerContactName: 'RT Seller', sellerContactPhone: '9800000002',
        status: 'APPROVED',
      },
    });
    propertyId = prop.id;
    void admin;
  }, 60000);

  afterAll(async () => {
    for (const s of sockets) {
      try { s.disconnect(); s.close(); } catch { /* ignore */ }
    }
    await new Promise<void>((resolve) => ioServer.close(() => resolve()));
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    await prisma.$disconnect();
  });

  it('rejects unauthenticated socket handshakes', async () => {
    const anon = connect();
    const err = await onceEvent<Error>(anon, 'connect_error');
    expect(err.message).toBe('Unauthorized');
  });

  it('delivers inquiry, chat, read receipt and report events to personal user rooms with privacy', async () => {
    const [sellerCookie, buyerCookie, adminCookie] = await Promise.all([
      loginCookies('seller@sridi.test', 'Seller@123'),
      loginCookies('buyer@sridi.test', 'Buyer@123'),
      loginCookies('admin@sridi.test', 'Admin@123'),
    ]);

    // Third user (outsider seller) must NOT receive events for someone else's conversation
    const outsiderReg = await request(app).post('/api/v1/auth/register').send({
      email: 'outsider@sridi.test', password: 'Seller@123', fullName: 'Outsider Seller', role: 'SELLER',
    });
    expect(outsiderReg.status).toBe(201);
    const outsiderCookie = await loginCookies('outsider@sridi.test', 'Seller@123');

    const sellerSock = await connectAuthenticated(sellerCookie);
    const buyerSock = await connectAuthenticated(buyerCookie);
    const adminSock = await connectAuthenticated(adminCookie);
    const outsiderSock = await connectAuthenticated(outsiderCookie);

    let outsiderMessages = 0;
    let outsiderNotifs = 0;
    outsiderSock.on('message:new', () => { outsiderMessages += 1; });
    outsiderSock.on('notification:new', () => { outsiderNotifs += 1; });
    outsiderSock.emit('conversation:join', 'some-random-conversation-id');

    // 1. Buyer creates inquiry -> seller (in user room only, NOT conversation room) gets notification + message
    const sellerNotifPromise = onceEvent<any>(sellerSock, 'notification:new');
    const sellerMsgPromise = onceEvent<any>(sellerSock, 'message:new');
    const sellerConvUpdPromise = onceEvent<any>(sellerSock, 'conversation:update');

    const inqRes = await request(app)
      .post('/api/v1/inquiries')
      .set('Cookie', buyerCookie)
      .send({ propertyId, message: 'Hello seller, is this villa available for viewing?' });
    expect(inqRes.status).toBe(201);
    const conversationId = inqRes.body.data.conversation.id as string;
    const inquiryId = inqRes.body.data.inquiry.id as string;

    const [sellerNotif, sellerMsg, sellerConvUpd] = await Promise.all([sellerNotifPromise, sellerMsgPromise, sellerConvUpdPromise]);
    expect(sellerNotif.type).toBe('NEW_INQUIRY');
    expect(sellerNotif.id).toBeTruthy();
    expect(sellerNotif.title).toBeTruthy();
    expect(sellerNotif.link).toBe(`/dashboard/seller/messages?conversation=${conversationId}`);
    expect(sellerMsg.body).toContain('Hello seller');
    expect(sellerMsg.sender?.id).toBe(buyerId);
    expect(sellerConvUpd.updatedAt).toBeTruthy();

    // Join both participants to the conversation room to verify deduplicated message:new delivery
    sellerSock.emit('conversation:join', conversationId);
    buyerSock.emit('conversation:join', conversationId);
    await sleep(200);

    let sellerMsgCount = 0;
    sellerSock.on('message:new', () => { sellerMsgCount += 1; });

    // 2. Seller replies -> inquiry flips to RESPONDED, buyer gets deep-linked notification
    const buyerNotifPromise = onceEvent<any>(buyerSock, 'notification:new');
    const replyRes = await request(app)
      .post(`/api/v1/conversations/${conversationId}/messages`)
      .set('Cookie', sellerCookie)
      .send({ body: 'Yes, Saturday at 10 AM is available.' });
    expect(replyRes.status).toBe(201);
    const replyNotif = await buyerNotifPromise;
    expect(replyNotif.type).toBe('NEW_MESSAGE');
    expect(replyNotif.link).toBe(`/dashboard/buyer/messages?conversation=${conversationId}`);
    await sleep(300);
    // Seller is in BOTH conversation room and user room -> must receive its own broadcast at most once
    expect(sellerMsgCount).toBe(1);

    // 3. Buyer marks conversation read -> seller receives messages:read with readerId
    const readReceiptPromise = onceEvent<any>(sellerSock, 'messages:read');
    const readRes = await request(app)
      .post(`/api/v1/conversations/${conversationId}/read`)
      .set('Cookie', buyerCookie);
    expect(readRes.status).toBe(200);
    const readReceipt = await readReceiptPromise;
    expect(readReceipt.conversationId).toBe(conversationId);
    expect(readReceipt.readerId).toBe(buyerId);

    // 4. Status close -> buyer gets inquiry:update and full notification object with link
    const buyerInqUpdPromise = onceEvent<any>(buyerSock, 'inquiry:update');
    const buyerStatusNotifPromise = onceEvent<any>(buyerSock, 'notification:new');
    const closeRes = await request(app)
      .patch(`/api/v1/inquiries/${inquiryId}/status`)
      .set('Cookie', sellerCookie)
      .send({ status: 'CLOSED' });
    expect(closeRes.status).toBe(200);
    const [inqUpd, statusNotif] = await Promise.all([buyerInqUpdPromise, buyerStatusNotifPromise]);
    expect(inqUpd.status).toBe('CLOSED');
    expect(statusNotif.title).toBeTruthy();
    expect(statusNotif.link).toBe(`/dashboard/buyer/messages?conversation=${conversationId}`);

    // 5. Report flow -> admin gets REPORT_RECEIVED deep link, buyer gets REPORT_RESOLVED deep link
    const adminReportNotifPromise = onceEvent<any>(adminSock, 'notification:new');
    const reportRes = await request(app)
      .post('/api/v1/reports')
      .set('Cookie', buyerCookie)
      .send({ propertyId, reason: 'INCORRECT_PRICE', details: 'Price looks off in realtime test.' });
    expect(reportRes.status).toBe(201);
    const adminReportNotif = await adminReportNotifPromise;
    expect(adminReportNotif.type).toBe('REPORT_RECEIVED');
    expect(adminReportNotif.link).toBe('/dashboard/admin/reports');
    expect(adminReportNotif.body).toContain('Realtime Test Villa');

    const buyerResolvedPromise = onceEvent<any>(buyerSock, 'notification:new');
    const reviewRes = await request(app)
      .patch(`/api/v1/admin/reports/${reportRes.body.data.id}`)
      .set('Cookie', adminCookie)
      .send({ status: 'ACTION_TAKEN', adminRemark: 'Corrected listing price.' });
    expect(reviewRes.status).toBe(200);
    const resolvedNotif = await buyerResolvedPromise;
    expect(resolvedNotif.type).toBe('REPORT_RESOLVED');
    expect(resolvedNotif.link).toBe('/dashboard/buyer/settings');
    expect(resolvedNotif.body).toContain('Corrected listing price');

    await sleep(200);
    expect(outsiderMessages).toBe(0);
    expect(outsiderNotifs).toBe(0);
  });
});
