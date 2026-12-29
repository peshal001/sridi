import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import fs from 'node:fs';
import path from 'node:path';
import type { Express } from 'express';
import { Prisma, PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Valid 1x1 PNG buffer
const PNG_1PX = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
);

let app: Express;
let houseCategoryId = '';
let landCategoryId = '';
let amenityId = '';
let adminId = '';
let sellerId = '';
let buyerId = '';

describe('Sridi API integration & workflow tests', () => {
  let adminHttp: request.SuperAgentTest;
  let sellerHttp: request.SuperAgentTest;
  let otherSellerHttp: request.SuperAgentTest;
  let buyerHttp: request.SuperAgentTest;
  const createdUploadUrls: string[] = [];

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    if (!process.env.DATABASE_URL?.includes('sridi_test')) {
      throw new Error(`Unsafe DATABASE_URL for tests: ${process.env.DATABASE_URL}`);
    }
    ({ app } = await import('../src/app'));

    // Truncate all tables safely in isolated test DB
    await prisma.$executeRawUnsafe('SET FOREIGN_KEY_CHECKS = 0');
    const tables = [
      'PropertyStatusHistory', 'AdminActivityLog', 'PlatformSetting', 'PropertyReport', 'Notification',
      'Message', 'Conversation', 'Inquiry', 'Favorite', 'PropertyAmenity', 'PropertyImage',
      'HouseDetail', 'LandDetail', 'Property', 'Amenity', 'PropertyCategory',
      'PasswordResetToken', 'RefreshToken', 'UserProfile', 'User',
    ];
    for (const t of tables) {
      await prisma.$executeRawUnsafe(`TRUNCATE TABLE \`${t}\``);
    }
    await prisma.$executeRawUnsafe('SET FOREIGN_KEY_CHECKS = 1');

    const adminHash = await bcrypt.hash('Admin@123', 10);
    const admin = await prisma.user.create({
      data: {
        email: 'admin@test.sridi',
        passwordHash: adminHash,
        role: 'ADMIN',
        profile: { create: { fullName: 'Test Admin' } },
      },
    });
    adminId = admin.id;

    const houseCat = await prisma.propertyCategory.create({
      data: { name: 'Residential House', slug: 'residential-house', type: 'HOUSE', isActive: true },
    });
    houseCategoryId = houseCat.id;
    const landCat = await prisma.propertyCategory.create({
      data: { name: 'Residential Land', slug: 'residential-land', type: 'LAND', isActive: true },
    });
    landCategoryId = landCat.id;
    const amenity = await prisma.amenity.create({
      data: { name: 'Parking', slug: 'parking', isActive: true },
    });
    amenityId = amenity.id;

    adminHttp = request.agent(app);
    sellerHttp = request.agent(app);
    otherSellerHttp = request.agent(app);
    buyerHttp = request.agent(app);

    const sReg = await sellerHttp.post('/api/v1/auth/register').send({
      email: 'seller@test.sridi', password: 'Seller@123', fullName: 'Test Seller', role: 'SELLER', phone: '9800000001',
    });
    expect(sReg.status).toBe(201);
    sellerId = sReg.body.data.user.id;

    const s2Reg = await otherSellerHttp.post('/api/v1/auth/register').send({
      email: 'seller2@test.sridi', password: 'Seller@123', fullName: 'Second Seller', role: 'SELLER',
    });
    expect(s2Reg.status).toBe(201);

    const bReg = await buyerHttp.post('/api/v1/auth/register').send({
      email: 'buyer@test.sridi', password: 'Buyer@1234', fullName: 'Test Buyer', role: 'BUYER', phone: '9800000009',
    });
    expect(bReg.status).toBe(201);
    buyerId = bReg.body.data.user.id;

    const aLogin = await adminHttp.post('/api/v1/auth/login').send({ email: 'admin@test.sridi', password: 'Admin@123' });
    expect(aLogin.status).toBe(200);
  });

  afterAll(async () => {
    const testUploadDir = path.resolve(process.env.UPLOAD_DIR ?? path.join(__dirname, '..', 'uploads-test'));
    if (path.basename(testUploadDir) === 'uploads-test' && fs.existsSync(testUploadDir)) {
      for (const entry of fs.readdirSync(testUploadDir)) {
        fs.rmSync(path.join(testUploadDir, entry), { force: true });
      }
    }
    void createdUploadUrls;
    await prisma.$disconnect();
  });

  it('GET /health responds with ok', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('ok');
  });

  it('sets HTTP-only cookies on registration and login, and rejects bad credentials', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({ email: 'buyer@test.sridi', password: 'Buyer@1234' });
    expect(res.status).toBe(200);
    const cookies = res.headers['set-cookie'] as unknown as string[];
    const joined = cookies.join(';');
    expect(joined).toContain('sridi_access=');
    expect(joined).toContain('sridi_refresh=');
    expect(joined.toLowerCase()).toContain('httponly');
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');

    const bad = await request(app).post('/api/v1/auth/login').send({ email: 'buyer@test.sridi', password: 'WrongPass1' });
    expect(bad.status).toBe(401);

    const me = await buyerHttp.get('/api/v1/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.data.user.email).toBe('buyer@test.sridi');
  });

  it('enforces role-based access control on admin and seller endpoints', async () => {
    expect((await request(app).get('/api/v1/admin/stats')).status).toBe(401);
    expect((await buyerHttp.get('/api/v1/admin/stats')).status).toBe(403);
    expect((await sellerHttp.get('/api/v1/admin/stats')).status).toBe(403);
    expect((await adminHttp.get('/api/v1/admin/stats')).status).toBe(200);
    expect(
      (await buyerHttp.post('/api/v1/properties').send({ title: 'Buyer cannot list' })).status,
    ).toBe(403);
  });

  it('rejects invalid registration passwords and duplicate emails', async () => {
    const weak = await request(app).post('/api/v1/auth/register').send({ email: 'weak@test.sridi', password: 'short', fullName: 'Weak User' });
    expect(weak.status).toBe(422);
    expect(Array.isArray(weak.body.errors)).toBe(true);

    const dup = await request(app).post('/api/v1/auth/register').send({ email: 'BUYER@test.sridi', password: 'Buyer@1234', fullName: 'Duplicate User' });
    expect([409, 422]).toContain(dup.status);
  });

  it('supports the full password reset flow with single-use tokens', async () => {
    const forgot = await request(app).post('/api/v1/auth/forgot-password').send({ email: 'buyer@test.sridi' });
    expect(forgot.status).toBe(200);
    const url: string | undefined = forgot.body.data.devResetUrl;
    expect(url).toBeTruthy();
    const token = new URL(url!).searchParams.get('token')!;

    const reset = await request(app).post('/api/v1/auth/reset-password').send({ token, password: 'NewBuyer@123' });
    expect(reset.status).toBe(200);

    // Token cannot be reused
    const replay = await request(app).post('/api/v1/auth/reset-password').send({ token, password: 'Another@123' });
    expect(replay.status).toBe(400);

    expect((await request(app).post('/api/v1/auth/login').send({ email: 'buyer@test.sridi', password: 'Buyer@1234' })).status).toBe(401);
    expect((await request(app).post('/api/v1/auth/login').send({ email: 'buyer@test.sridi', password: 'NewBuyer@123' })).status).toBe(200);
  });

  let draftPropertyId = '';
  let draftSlug = '';
  let landPropertyId = '';

  it('seller creates a multipart house draft with JSON-string houseDetail and normalized sqft', async () => {
    const res = await sellerHttp
      .post('/api/v1/properties')
      .field('title', 'Test Family House in Jawalakhel')
      .field('description', 'A spacious 4 bedroom family house with garden and parking near Jawalakhel.')
      .field('categoryId', houseCategoryId)
      .field('province', 'Bagmati')
      .field('district', 'Lalitpur')
      .field('municipality', 'Lalitpur Metropolitan City')
      .field('wardNumber', '3')
      .field('address', 'Jawalakhel Chowk')
      .field('priceNpr', '18500000')
      .field('areaValue', '4')
      .field('areaUnit', 'AANA')
      .field('sellerContactName', 'Test Seller')
      .field('sellerContactPhone', '9800000001')
      .field('sellerContactEmail', '')
      .field('negotiable', 'true')
      .field('houseDetail', JSON.stringify({ bedrooms: 4, bathrooms: 3, parkingSpaces: 1, furnishingStatus: 'SEMI_FURNISHED' }))
      .field('amenityIds', JSON.stringify([amenityId]))
      .attach('images', PNG_1PX, { filename: 'house.png', contentType: 'image/png' });

    expect(res.status).toBe(201);
    const p = res.body.data;
    draftPropertyId = p.id;
    draftSlug = p.slug;
    if (p.images?.[0]?.url) createdUploadUrls.push(p.images[0].url);
    expect(p.status).toBe('DRAFT');
    expect(p.areaSqft).toBeCloseTo(4 * 342.25, 4);
    expect(p.houseDetail.bedrooms).toBe(4);
    expect(p.amenities.length).toBe(1);
  });

  it('rejects non-image file uploads', async () => {
    const res = await sellerHttp
      .post('/api/v1/properties')
      .field('title', 'Bad Upload Attempt Property')
      .attach('images', Buffer.from('plain text'), { filename: 'notes.txt', contentType: 'text/plain' });
    expect(res.status).toBe(400);
  });

  it('enforces ownership and privacy on non-public listings', async () => {
    // Anonymous detail -> 404
    expect((await request(app).get(`/api/v1/properties/${draftSlug}`)).status).toBe(404);
    // Public listing search excludes DRAFT
    const publicList = await request(app).get('/api/v1/properties?limit=48');
    expect(publicList.status).toBe(200);
    expect(publicList.body.data.some((x: { id: string }) => x.id === draftPropertyId)).toBe(false);
    // Another seller cannot view detail or edit it
    expect((await otherSellerHttp.get(`/api/v1/properties/${draftSlug}`)).status).toBe(404);
    expect((await otherSellerHttp.patch(`/api/v1/properties/${draftPropertyId}`).send({ priceNpr: 1 })).status).toBe(403);
    // Buyer cannot edit it
    expect((await buyerHttp.patch(`/api/v1/properties/${draftPropertyId}`).send({ priceNpr: 1 })).status).toBe(403);
    // Owner and admin CAN view detail via { property, related } shape
    const ownerView = await sellerHttp.get(`/api/v1/properties/${draftSlug}`);
    expect(ownerView.status).toBe(200);
    expect(ownerView.body.data.property.id).toBe(draftPropertyId);
    expect(ownerView.body.data.property.sellerContactPhone).toBe('9800000001');
    expect((await adminHttp.get(`/api/v1/properties/${draftSlug}`)).status).toBe(200);
  });

  it('requires a photograph before submitting for approval', async () => {
    const noImg = await sellerHttp.post('/api/v1/properties').send({
      title: 'Draft Without Any Photo',
      description: 'This draft intentionally has no photo uploaded yet for testing.',
      categoryId: landCategoryId,
      province: 'Bagmati',
      district: 'Kathmandu',
      municipality: 'Kathmandu Metropolitan City',
      address: 'Boudha',
      priceNpr: 9000000,
      areaValue: 1,
      areaUnit: 'ROPANI',
      sellerContactName: 'Test Seller',
      sellerContactPhone: '9800000001',
      landDetail: JSON.stringify({ roadType: 'BLACKTOP', landUseCategory: 'RESIDENTIAL' }),
    });
    expect(noImg.status).toBe(201);
    landPropertyId = noImg.body.data.id;
    expect((await sellerHttp.post(`/api/v1/properties/${landPropertyId}/submit`)).status).toBe(400);
  });

  it('runs DRAFT -> PENDING -> REJECTED -> PENDING -> APPROVED lifecycle with notifications and public visibility', async () => {
    // DRAFT -> PENDING
    const submit1 = await sellerHttp.post(`/api/v1/properties/${draftPropertyId}/submit`);
    expect(submit1.status).toBe(200);
    expect(submit1.body.data.status).toBe('PENDING');

    // PENDING is not public yet
    expect((await request(app).get(`/api/v1/properties/${draftSlug}`)).status).toBe(404);

    // Admin queue contains it
    const queue = await adminHttp.get('/api/v1/admin/approvals');
    expect(queue.body.data.some((p: { id: string }) => p.id === draftPropertyId)).toBe(true);

    // Rejection requires remarks
    const rejectNoRemarks = await adminHttp.patch(`/api/v1/admin/properties/${draftPropertyId}/review`).send({ status: 'REJECTED' });
    expect(rejectNoRemarks.status).toBe(400);

    // Reject with remarks
    const rejected = await adminHttp
      .patch(`/api/v1/admin/properties/${draftPropertyId}/review`)
      .send({ status: 'REJECTED', remarks: 'Please add clearer road-front photos.' });
    expect(rejected.status).toBe(200);
    expect(rejected.body.data.status).toBe('REJECTED');

    // Seller sees adminRemarks and receives notification
    const mine = await sellerHttp.get('/api/v1/properties/mine');
    const mineRow = mine.body.data.find((p: { id: string }) => p.id === draftPropertyId);
    expect(mineRow.adminRemarks).toContain('clearer road-front');
    const notifs1 = await sellerHttp.get('/api/v1/notifications');
    expect(notifs1.body.data.items.some((n: { type: string }) => n.type === 'LISTING_REJECTED')).toBe(true);

    // Resubmit from REJECTED
    expect((await sellerHttp.post(`/api/v1/properties/${draftPropertyId}/submit`)).status).toBe(200);

    // Approve
    const approved = await adminHttp
      .patch(`/api/v1/admin/properties/${draftPropertyId}/review`)
      .send({ status: 'APPROVED', remarks: 'Approved for listing.' });
    expect(approved.status).toBe(200);
    expect(approved.body.data.status).toBe('APPROVED');

    // Now public
    const pubDetail = await request(app).get(`/api/v1/properties/${draftSlug}`);
    expect(pubDetail.status).toBe(200);
    expect(pubDetail.body.data.property.status).toBe('APPROVED');
    expect(pubDetail.body.data.property.sellerContactPhone).toBe('9800000001');

    // Feature it and confirm in featured list
    expect((await adminHttp.patch(`/api/v1/admin/properties/${draftPropertyId}/feature`).send({ isFeatured: true })).status).toBe(200);
    const featured = await request(app).get('/api/v1/properties/featured');
    expect(featured.body.data.some((p: { id: string }) => p.id === draftPropertyId)).toBe(true);
  });

  it('supports buyer favorites, inquiries, chat messaging and inquiry status updates', async () => {
    // Favorite toggle
    const fav1 = await buyerHttp.post(`/api/v1/favorites/${draftPropertyId}`);
    expect(fav1.status).toBe(201);
    expect(fav1.body.data.isFavorite).toBe(true);
    const favList = await buyerHttp.get('/api/v1/favorites');
    expect(favList.body.data.some((p: { id: string }) => p.id === draftPropertyId)).toBe(true);

    // Only BUYER role can create inquiries (sellers/admins get 403, anonymous gets 401)
    expect((await sellerHttp.post(`/api/v1/inquiries`).send({ propertyId: draftPropertyId, message: 'Self inquiry test' })).status).toBe(403);
    expect((await adminHttp.post(`/api/v1/inquiries`).send({ propertyId: draftPropertyId, message: 'Admin inquiry test' })).status).toBe(403);
    expect((await request(app).post('/api/v1/inquiries').send({ propertyId: draftPropertyId, message: 'Anonymous inquiry test' })).status).toBe(401);

    // Buyer sends inquiry
    const inq = await buyerHttp.post('/api/v1/inquiries').send({
      propertyId: draftPropertyId,
      message: 'Is the price negotiable and is the road access 20 feet wide?',
    });
    expect(inq.status).toBe(201);
    const conversationId = inq.body.data.conversation.id as string;

    // Seller sees conversation and replies
    const convs = await sellerHttp.get('/api/v1/conversations');
    expect(convs.body.data.some((c: { id: string; unreadCount: number }) => c.id === conversationId && c.unreadCount >= 1)).toBe(true);

    const reply = await sellerHttp.post(`/api/v1/conversations/${conversationId}/messages`).send({ body: 'Yes, the price is slightly negotiable and road is 20 feet blacktop.' });
    expect(reply.status).toBe(201);

    // Buyer reads messages and marks read
    const msgs = await buyerHttp.get(`/api/v1/conversations/${conversationId}/messages`);
    expect(msgs.status).toBe(200);
    expect(msgs.body.data.messages.length).toBeGreaterThanOrEqual(2);
    expect((await buyerHttp.post(`/api/v1/conversations/${conversationId}/read`)).status).toBe(200);

    // Seller marks inquiry responded
    const inquiryId = inq.body.data.inquiry.id as string;
    const upd = await sellerHttp.patch(`/api/v1/inquiries/${inquiryId}/status`).send({ status: 'RESPONDED' });
    expect(upd.status).toBe(200);

    // Buyer sees updated inquiry status and phone/contact details
    const buyerInqs = await buyerHttp.get('/api/v1/inquiries?as=buyer');
    const buyerInqRow = buyerInqs.body.data.find((i: { id: string }) => i.id === inquiryId);
    expect(buyerInqRow.status).toBe('RESPONDED');
    expect(buyerInqRow.seller.profile.phone).toBe('9800000001');
    expect(buyerInqRow.conversation.id).toBe(conversationId);

    // Conversations include inquiry, inquiryId, and phone-aware participant profiles
    const sellerConvsAfter = await sellerHttp.get('/api/v1/conversations');
    const sellerConvRow = sellerConvsAfter.body.data.find((c: { id: string }) => c.id === conversationId);
    expect(sellerConvRow.inquiryId).toBe(inquiryId);
    expect(sellerConvRow.inquiry.status).toBe('RESPONDED');
    expect(sellerConvRow.buyer.profile.phone).toBe('9800000009');
    expect(sellerConvRow.seller.profile.phone).toBe('9800000001');
  });

  it('reuses one thread per buyer/property, enforces close/reopen rules, read receipts and seller stats', async () => {
    const buyerInqs = await buyerHttp.get('/api/v1/inquiries?as=buyer');
    const prior = buyerInqs.body.data.find((i: { propertyId: string }) => i.propertyId === draftPropertyId);
    expect(prior).toBeTruthy();

    // Re-sending via POST /inquiries on a non-closed thread appends a message instead of duplicating
    const followUp = await buyerHttp.post('/api/v1/inquiries').send({
      propertyId: draftPropertyId,
      message: 'Follow-up: can we schedule a site visit this Sunday morning?',
    });
    expect(followUp.status).toBe(200);
    expect(followUp.body.data.isExisting).toBe(true);
    expect(followUp.body.data.inquiry.id).toBe(prior.id);
    expect(followUp.body.data.conversation.id).toBe(prior.conversation.id);
    expect(followUp.body.data.inquiry.status).toBe('OPEN');
    expect(followUp.body.data.message.body).toContain('Sunday morning');
    expect(followUp.body.data.firstMessage.id).toBe(followUp.body.data.message.id);

    const conversationId = prior.conversation.id as string;
    const inquiryId = prior.id as string;

    // Exactly one conversation thread exists for this (property, buyer)
    const sellerConvs = await sellerHttp.get('/api/v1/conversations');
    const matching = sellerConvs.body.data.filter((c: { property: { id: string } }) => c.property.id === draftPropertyId);
    expect(matching.length).toBe(1);
    expect(matching[0].inquiry.status).toBe('OPEN');

    // Non-participants are blocked from reading messages or changing status
    expect((await otherSellerHttp.get(`/api/v1/conversations/${conversationId}/messages`)).status).toBe(403);
    expect((await otherSellerHttp.patch(`/api/v1/inquiries/${inquiryId}/status`).send({ status: 'CLOSED' })).status).toBe(403);

    // Buyer cannot mark RESPONDED
    expect((await buyerHttp.patch(`/api/v1/inquiries/${inquiryId}/status`).send({ status: 'RESPONDED' })).status).toBe(400);

    // Seller stats expose unread message / notification and open inquiry counts
    const statsBefore = await sellerHttp.get('/api/v1/properties/seller/stats');
    expect(statsBefore.status).toBe(200);
    expect(statsBefore.body.data.unreadMessages).toBeGreaterThanOrEqual(1);
    expect(typeof statsBefore.body.data.openInquiries).toBe('number');
    expect(typeof statsBefore.body.data.unreadNotifications).toBe('number');

    // Seller marks conversation read -> unreadCount clears and messages flip isRead
    expect((await sellerHttp.post(`/api/v1/conversations/${conversationId}/read`)).status).toBe(200);
    const convsAfterRead = await sellerHttp.get('/api/v1/conversations');
    expect(convsAfterRead.body.data.find((c: { id: string }) => c.id === conversationId).unreadCount).toBe(0);
    const msgsAfterRead = await sellerHttp.get(`/api/v1/conversations/${conversationId}/messages`);
    for (const m of msgsAfterRead.body.data.messages.filter((m: { senderId: string }) => m.senderId !== sellerId)) {
      expect(m.isRead).toBe(true);
    }

    // Close thread -> messaging and new inquiry form submissions are blocked until reopened
    const closeRes = await sellerHttp.patch(`/api/v1/inquiries/${inquiryId}/status`).send({ status: 'CLOSED' });
    expect(closeRes.status).toBe(200);
    expect((await buyerHttp.post(`/api/v1/conversations/${conversationId}/messages`).send({ body: 'Should be blocked' })).status).toBe(400);
    expect((await sellerHttp.post(`/api/v1/conversations/${conversationId}/messages`).send({ body: 'Also blocked' })).status).toBe(400);
    expect((await buyerHttp.post('/api/v1/inquiries').send({ propertyId: draftPropertyId, message: 'Blocked while closed' })).status).toBe(400);

    // Owning buyer can reopen; seller reply flips status to RESPONDED; buyer message flips back to OPEN
    const reopen = await buyerHttp.patch(`/api/v1/inquiries/${inquiryId}/status`).send({ status: 'OPEN' });
    expect(reopen.status).toBe(200);
    expect(reopen.body.data.status).toBe('OPEN');
    expect((await buyerHttp.post(`/api/v1/conversations/${conversationId}/messages`).send({ body: 'Reopening - is Saturday 11 AM fine?' })).status).toBe(201);
    expect((await sellerHttp.post(`/api/v1/conversations/${conversationId}/messages`).send({ body: 'Yes, Saturday 11 AM works.' })).status).toBe(201);
    const afterSellerReply = await buyerHttp.get('/api/v1/inquiries?as=buyer');
    expect(afterSellerReply.body.data.find((i: { id: string }) => i.id === inquiryId).status).toBe('RESPONDED');
    expect((await buyerHttp.post(`/api/v1/conversations/${conversationId}/messages`).send({ body: 'Great, see you then!' })).status).toBe(201);
    const afterBuyerReply = await buyerHttp.get('/api/v1/inquiries?as=buyer');
    expect(afterBuyerReply.body.data.find((i: { id: string }) => i.id === inquiryId).status).toBe('OPEN');

    // Buyer close is also permitted
    expect((await buyerHttp.patch(`/api/v1/inquiries/${inquiryId}/status`).send({ status: 'CLOSED' })).status).toBe(200);
    expect((await buyerHttp.patch(`/api/v1/inquiries/${inquiryId}/status`).send({ status: 'OPEN' })).status).toBe(200);

    // True unread notification count reflects DB total
    const notifRes = await sellerHttp.get('/api/v1/notifications');
    const dbUnread = await prisma.notification.count({ where: { userId: sellerId, isRead: false } });
    expect(notifRes.body.data.unread).toBe(dbUnread);
  });

  it('handles property reports and admin moderation with reporter notification', async () => {
    const report = await buyerHttp.post('/api/v1/reports').send({
      propertyId: draftPropertyId,
      reason: 'INCORRECT_PRICE',
      details: 'Suspected mismatch in quoted area rate.',
    });
    expect(report.status).toBe(201);
    const reportId = report.body.data.id as string;

    const list = await adminHttp.get('/api/v1/admin/reports?status=PENDING');
    expect(list.body.data.some((r: { id: string }) => r.id === reportId)).toBe(true);

    const review = await adminHttp.patch(`/api/v1/admin/reports/${reportId}`).send({
      status: 'ACTION_TAKEN',
      adminRemark: 'Price clarified with seller; listing details updated.',
    });
    expect(review.status).toBe(200);

    const notifs = await buyerHttp.get('/api/v1/notifications');
    const resolvedNotif = notifs.body.data.items.find((n: { type: string }) => n.type === 'REPORT_RESOLVED');
    expect(resolvedNotif).toBeTruthy();
    expect(resolvedNotif.link).toBe('/dashboard/buyer/settings');
    expect((await buyerHttp.patch('/api/v1/notifications/read-all')).status).toBe(200);
  });

  it('blocks self-reports and duplicate pending reports and notifies admins/reporters with deep links', async () => {
    // Seller cannot report their own property
    const selfReport = await sellerHttp.post('/api/v1/reports').send({ propertyId: draftPropertyId, reason: 'OTHER', details: 'Self report should fail' });
    expect(selfReport.status).toBe(400);

    // Buyer reports the property (previous report above was already reviewed)
    const first = await buyerHttp.post('/api/v1/reports').send({ propertyId: draftPropertyId, reason: 'MISLEADING_PHOTOS', details: 'Duplicate pending guard test' });
    expect(first.status).toBe(201);
    const reportId = first.body.data.id as string;

    // Same buyer cannot submit another PENDING report for the same property
    const dup = await buyerHttp.post('/api/v1/reports').send({ propertyId: draftPropertyId, reason: 'OTHER' });
    expect(dup.status).toBe(409);

    // All active admins receive a REPORT_RECEIVED notification with deep link to /dashboard/admin/reports
    const adminNotifs = await adminHttp.get('/api/v1/notifications');
    const received = adminNotifs.body.data.items.find((n: { type: string; link?: string }) => n.type === 'REPORT_RECEIVED' && n.link === '/dashboard/admin/reports');
    expect(received).toBeTruthy();

    // Admin reviews -> reporter gets REPORT_RESOLVED with deep link to their reports view
    expect((await adminHttp.patch(`/api/v1/admin/reports/${reportId}`).send({ status: 'REVIEWED', adminRemark: 'Reviewed by admin team.' })).status).toBe(200);
    const buyerNotifs = await buyerHttp.get('/api/v1/notifications');
    const resolved = buyerNotifs.body.data.items.find((n: { type: string; body: string }) => n.type === 'REPORT_RESOLVED' && n.body.includes('Reviewed by admin team'));
    expect(resolved).toBeTruthy();
    expect(resolved.link).toBe('/dashboard/buyer/settings');

    // Once reviewed (no longer PENDING), buyer may submit a fresh report
    const afterReview = await buyerHttp.post('/api/v1/reports').send({ propertyId: draftPropertyId, reason: 'OTHER', details: 'New concern after review' });
    expect(afterReview.status).toBe(201);
    expect((await adminHttp.patch(`/api/v1/admin/reports/${afterReview.body.data.id}`).send({ status: 'DISMISSED', adminRemark: 'No further action needed.' })).status).toBe(200);
  });

  it('manages categories and amenities (CRUD with auto slugs and delete guards)', async () => {
    const cat = await adminHttp.post('/api/v1/admin/categories').send({ name: 'Commercial Shop', type: 'COMMERCIAL', sortOrder: 5 });
    expect(cat.status).toBe(201);
    expect(cat.body.data.slug).toBe('commercial-shop');
    const newCatId = cat.body.data.id as string;

    const upd = await adminHttp.patch(`/api/v1/admin/categories/${newCatId}`).send({ isActive: false });
    expect(upd.status).toBe(200);

    // Cannot delete category with active properties
    const guard = await adminHttp.delete(`/api/v1/admin/categories/${houseCategoryId}`);
    expect(guard.status).toBe(400);

    expect((await adminHttp.delete(`/api/v1/admin/categories/${newCatId}`)).status).toBe(200);

    // Partial updates preserve slug, sortOrder, type, and name when toggling isActive
    const partialCat = await adminHttp.post('/api/v1/admin/categories').send({ name: 'Partial Update Duplex', type: 'HOUSE', sortOrder: 9 });
    expect(partialCat.status).toBe(201);
    const partialCatId = partialCat.body.data.id as string;
    const originalSlug = partialCat.body.data.slug as string;
    const toggled = await adminHttp.patch(`/api/v1/admin/categories/${partialCatId}`).send({ isActive: false, slug: 'attempted-slug-hijack' });
    expect(toggled.status).toBe(200);
    expect(toggled.body.data.slug).toBe(originalSlug);
    expect(toggled.body.data.sortOrder).toBe(9);
    expect(toggled.body.data.type).toBe('HOUSE');
    expect(toggled.body.data.name).toBe('Partial Update Duplex');

    // Re-activate and verify slug is still unchanged, then create a property in it
    const reactivated = await adminHttp.patch(`/api/v1/admin/categories/${partialCatId}`).send({ isActive: true });
    expect(reactivated.status).toBe(200);
    expect(reactivated.body.data.slug).toBe(originalSlug);
    expect(reactivated.body.data.sortOrder).toBe(9);

    // Soft-deleted property still references its category -> delete returns 400 (never 500)
    const draftInCat = await sellerHttp.post('/api/v1/properties').send({
      title: 'Soft Deleted Reference Property',
      description: 'Draft property used to verify category delete guard with soft-deleted listings.',
      categoryId: partialCatId,
      province: 'Bagmati', district: 'Lalitpur', municipality: 'Lalitpur', address: 'Harisiddhi',
      priceNpr: 9500000, areaValue: 2, areaUnit: 'AANA',
      sellerContactName: 'Test Seller', sellerContactPhone: '9800000001',
    });
    expect(draftInCat.status).toBe(201);
    expect((await sellerHttp.delete(`/api/v1/properties/${draftInCat.body.data.id}`)).status).toBe(200);
    expect((await adminHttp.delete(`/api/v1/admin/categories/${partialCatId}`)).status).toBe(400);

    const amPartial = await adminHttp.post('/api/v1/admin/amenities').send({ name: 'Rainwater Harvesting Tank' });
    expect(amPartial.status).toBe(201);
    const amSlug = amPartial.body.data.slug as string;
    const amToggled = await adminHttp.patch(`/api/v1/admin/amenities/${amPartial.body.data.id}`).send({ isActive: false });
    expect(amToggled.status).toBe(200);
    expect(amToggled.body.data.slug).toBe(amSlug);
    expect(amToggled.body.data.isActive).toBe(false);
    expect((await adminHttp.delete(`/api/v1/admin/amenities/${amPartial.body.data.id}`)).status).toBe(200);

    const am = await adminHttp.post('/api/v1/admin/amenities').send({ name: 'Solar Water Heater' });
    expect(am.status).toBe(201);
    expect(am.body.data.slug).toBe('solar-water-heater');
    expect((await adminHttp.delete(`/api/v1/admin/amenities/${am.body.data.id}`)).status).toBe(200);
  });

  it('supports platform settings update and audit activity logging', async () => {
    const patch = await adminHttp.patch('/api/v1/admin/settings').send({
      settings: { contactPhone: '+977-9811111111', supportHours: 'Sun-Fri 10:00-17:00' },
    });
    expect(patch.status).toBe(200);
    const get = await adminHttp.get('/api/v1/admin/settings');
    expect(get.body.data.contactPhone).toBe('+977-9811111111');
    expect(get.body.data.supportHours).toBe('Sun-Fri 10:00-17:00');

    const logs = await adminHttp.get('/api/v1/admin/activity-logs');
    expect(logs.status).toBe(200);
    expect(logs.body.data.length).toBeGreaterThan(0);
    expect(logs.body.meta.total).toBeGreaterThan(0);
  });

  it('allows seller to mark APPROVED listing as RESERVED and SOLD, keeping them publicly visible', async () => {
    expect((await sellerHttp.patch(`/api/v1/properties/${draftPropertyId}/status`).send({ status: 'RESERVED' })).status).toBe(200);
    expect((await sellerHttp.patch(`/api/v1/properties/${draftPropertyId}/status`).send({ status: 'SOLD' })).status).toBe(200);
    const pub = await request(app).get(`/api/v1/properties/${draftSlug}`);
    expect(pub.status).toBe(200);
    expect(pub.body.data.property.status).toBe('SOLD');

    // Soft-delete listing -> disappears from public and owner active lists
    expect((await sellerHttp.delete(`/api/v1/properties/${draftPropertyId}`)).status).toBe(200);
    expect((await request(app).get(`/api/v1/properties/${draftSlug}`)).status).toBe(404);
    void landPropertyId;
  });

  it('allows CORS from all configured CLIENT_URL origins and rejects unknown origins', async () => {
    const allowed = await request(app).get('/api/v1/health').set('Origin', 'http://127.0.0.1:3000');
    expect(allowed.headers['access-control-allow-origin']).toBe('http://127.0.0.1:3000');
    const primary = await request(app).get('/api/v1/health').set('Origin', 'http://localhost:3000');
    expect(primary.headers['access-control-allow-origin']).toBe('http://localhost:3000');
    const blocked = await request(app).get('/api/v1/health').set('Origin', 'http://evil.example');
    expect(blocked.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('exposes safe public settings and strictly validates admin settings updates', async () => {
    const pub = await request(app).get('/api/v1/settings/public');
    expect(pub.status).toBe(200);
    expect(typeof pub.body.data.siteName).toBe('string');
    expect(typeof pub.body.data.contactEmail).toBe('string');
    expect(typeof pub.body.data.disclaimer).toBe('string');

    const patch = await adminHttp.patch('/api/v1/admin/settings').send({
      settings: { supportHours: 'Sun-Fri 9:00-18:00', internalOnlyKey: 'not-for-public-feed' },
    });
    expect(patch.status).toBe(200);

    const pubAfter = await request(app).get('/api/v1/settings/public');
    expect(pubAfter.body.data.supportHours).toBe('Sun-Fri 9:00-18:00');
    expect(pubAfter.body.data.internalOnlyKey).toBeUndefined();

    const adminGet = await adminHttp.get('/api/v1/admin/settings');
    expect(adminGet.body.data.internalOnlyKey).toBe('not-for-public-feed');

    expect((await adminHttp.patch('/api/v1/admin/settings').send({ settings: { contactEmail: 'not-an-email' } })).status).toBe(422);
    expect((await adminHttp.patch('/api/v1/admin/settings').send({ settings: {} })).status).toBe(422);
    expect((await adminHttp.patch('/api/v1/admin/settings').send({ settings: { siteName: 123 } })).status).toBe(422);
    expect((await adminHttp.patch('/api/v1/admin/settings').send({ settings: { constructor: 'bad' } })).status).toBe(422);
    expect((await buyerHttp.patch('/api/v1/admin/settings').send({ settings: { siteName: 'Hacked' } })).status).toBe(403);
  });

  it('uploads, replaces and removes profile avatars with safe disk cleanup', async () => {
    const testUploadDir = process.env.UPLOAD_DIR!;
    const first = await sellerHttp
      .post('/api/v1/auth/profile/avatar')
      .attach('avatar', PNG_1PX, { filename: 'avatar-one.png', contentType: 'image/png' });
    expect(first.status).toBe(200);
    expect(first.body.data.user.fullName).toBe('Test Seller');
    const firstUrl = first.body.data.user.profile.avatarUrl as string;
    expect(firstUrl.startsWith('/uploads/')).toBe(true);
    const firstFile = path.join(testUploadDir, path.basename(firstUrl));
    expect(fs.existsSync(firstFile)).toBe(true);

    // Non-image avatar rejected
    expect((await sellerHttp.post('/api/v1/auth/profile/avatar').attach('avatar', Buffer.from('text'), { filename: 'a.txt', contentType: 'text/plain' })).status).toBe(400);

    // Replace avatar -> old file removed, new file present
    const second = await sellerHttp
      .post('/api/v1/auth/profile/avatar')
      .attach('avatar', PNG_1PX, { filename: 'avatar-two.png', contentType: 'image/png' });
    expect(second.status).toBe(200);
    const secondUrl = second.body.data.user.profile.avatarUrl as string;
    expect(secondUrl).not.toBe(firstUrl);
    expect(fs.existsSync(firstFile)).toBe(false);
    expect(fs.existsSync(path.join(testUploadDir, path.basename(secondUrl)))).toBe(true);

    // GET /auth/profile also returns fullName consistently
    const prof = await sellerHttp.get('/api/v1/auth/profile');
    expect(prof.body.data.user.fullName).toBe('Test Seller');

    // Remove avatar -> file unlinked and avatarUrl cleared
    const removed = await sellerHttp.delete('/api/v1/auth/profile/avatar');
    expect(removed.status).toBe(200);
    expect(removed.body.data.user.profile.avatarUrl).toBeNull();
    expect(fs.existsSync(path.join(testUploadDir, path.basename(secondUrl)))).toBe(false);

    // Missing file -> 400
    expect((await sellerHttp.post('/api/v1/auth/profile/avatar')).status).toBe(400);
  });

  it('deletes individual property images, protects ownership, and keeps seed/shared files safe', async () => {
    const create = await sellerHttp
      .post('/api/v1/properties')
      .field('title', 'Image Management Draft Listing')
      .field('description', 'Listing used to verify image deletion, reordering and file cleanup.')
      .field('categoryId', houseCategoryId)
      .field('province', 'Bagmati')
      .field('district', 'Lalitpur')
      .field('municipality', 'Lalitpur Metropolitan City')
      .field('address', 'Sanepa Height')
      .field('priceNpr', '12000000')
      .field('areaValue', '3')
      .field('areaUnit', 'AANA')
      .field('sellerContactName', 'Test Seller')
      .field('sellerContactPhone', '9800000001')
      .attach('images', PNG_1PX, { filename: 'img-a.png', contentType: 'image/png' })
      .attach('images', PNG_1PX, { filename: 'img-b.png', contentType: 'image/png' });
    expect(create.status).toBe(201);
    const propertyId = create.body.data.id as string;
    const images = create.body.data.images as Array<{ id: string; url: string }>;
    expect(images.length).toBe(2);

    const testUploadDir = process.env.UPLOAD_DIR!;
    const firstFile = path.join(testUploadDir, path.basename(images[0].url));

    // Another seller cannot delete this image
    expect((await otherSellerHttp.delete(`/api/v1/properties/${propertyId}/images/${images[0].id}`)).status).toBe(403);

    const del = await sellerHttp.delete(`/api/v1/properties/${propertyId}/images/${images[0].id}`);
    expect(del.status).toBe(200);
    expect(del.body.data.images.length).toBe(1);
    expect(del.body.data.images[0].isPrimary).toBe(true);
    const remainingDbImage = await prisma.propertyImage.findUniqueOrThrow({ where: { id: images[1].id } });
    expect(remainingDbImage.sortOrder).toBe(0);
    expect(remainingDbImage.isPrimary).toBe(true);
    expect(fs.existsSync(firstFile)).toBe(false);

    // Unknown image id -> 404
    expect((await sellerHttp.delete(`/api/v1/properties/${propertyId}/images/nonexistent-id`)).status).toBe(404);

    // Seed-named files are never unlinked
    const seedName = 'seed-protected-test.jpg';
    const seedPath = path.join(testUploadDir, seedName);
    fs.writeFileSync(seedPath, PNG_1PX);
    const { unlinkUnreferencedUpload } = await import('../src/services/uploadService');
    await unlinkUnreferencedUpload(`/uploads/${seedName}`);
    expect(fs.existsSync(seedPath)).toBe(true);
  });

  it('enforces active category and amenity rules and filters inactive catalog items publicly', async () => {
    const catRes = await adminHttp.post('/api/v1/admin/categories').send({ name: 'Temporary Villa Category', type: 'HOUSE' });
    expect(catRes.status).toBe(201);
    const tempCatId = catRes.body.data.id as string;

    const amRes = await adminHttp.post('/api/v1/admin/amenities').send({ name: 'Temporary Elevator Amenity' });
    expect(amRes.status).toBe(201);
    const tempAmId = amRes.body.data.id as string;

    expect((await adminHttp.patch(`/api/v1/admin/categories/${tempCatId}`).send({ isActive: false })).status).toBe(200);
    expect((await adminHttp.patch(`/api/v1/admin/amenities/${tempAmId}`).send({ isActive: false })).status).toBe(200);

    // Public catalog lists exclude inactive rows; admin all=true includes them
    expect((await request(app).get('/api/v1/categories')).body.data.some((c: { id: string }) => c.id === tempCatId)).toBe(false);
    expect((await adminHttp.get('/api/v1/categories?all=true')).body.data.some((c: { id: string }) => c.id === tempCatId)).toBe(true);
    expect((await request(app).get('/api/v1/amenities')).body.data.some((a: { id: string }) => a.id === tempAmId)).toBe(false);

    // Inactive category rejected on create
    const badCat = await sellerHttp.post('/api/v1/properties').send({
      title: 'Inactive Category Property Test',
      description: 'Should fail because selected category is deactivated.',
      categoryId: tempCatId,
      province: 'Bagmati', district: 'Lalitpur', municipality: 'Lalitpur', address: 'Pulchowk',
      priceNpr: 10000000, areaValue: 2, areaUnit: 'AANA',
      sellerContactName: 'Seller', sellerContactPhone: '9800000001',
    });
    expect(badCat.status).toBe(400);

    // Inactive amenity rejected on create
    const baseFields = {
      title: 'Duplicate Amenities Property Test',
      description: 'Verifies amenity deduplication and active amenity validation.',
      categoryId: houseCategoryId,
      province: 'Bagmati', district: 'Lalitpur', municipality: 'Lalitpur', address: 'Jhamsikhel',
      priceNpr: 11000000, areaValue: 2, areaUnit: 'AANA',
      sellerContactName: 'Seller', sellerContactPhone: '9800000001',
    };
    expect((await sellerHttp.post('/api/v1/properties').send({ ...baseFields, amenityIds: [tempAmId] })).status).toBe(400);

    // Duplicate amenity IDs are deduplicated cleanly
    const dupOk = await sellerHttp.post('/api/v1/properties').send({ ...baseFields, amenityIds: [amenityId, amenityId] });
    expect(dupOk.status).toBe(201);
    expect(dupOk.body.data.amenities.length).toBe(1);
  });

  it('suspends and reactivates users, blocking suspended accounts immediately', async () => {
    const buyerUser = await prisma.user.findUniqueOrThrow({ where: { email: 'buyer@test.sridi' } });
    const suspend = await adminHttp.patch(`/api/v1/admin/users/${buyerUser.id}/status`).send({ isSuspended: true, reason: 'Policy test suspension' });
    expect(suspend.status).toBe(200);

    // Fresh login is blocked or /me is 403 when suspended
    const suspendedMe = await buyerHttp.get('/api/v1/auth/me');
    expect([401, 403]).toContain(suspendedMe.status);
    const suspendedLogin = await request(app).post('/api/v1/auth/login').send({ email: 'buyer@test.sridi', password: 'NewBuyer@123' });
    expect([401, 403]).toContain(suspendedLogin.status);

    const reactivate = await adminHttp.patch(`/api/v1/admin/users/${buyerUser.id}/status`).send({ isSuspended: false });
    expect(reactivate.status).toBe(200);
    expect((await request(app).post('/api/v1/auth/login').send({ email: 'buyer@test.sridi', password: 'NewBuyer@123' })).status).toBe(200);

    expect(adminId && sellerId && buyerId).toBeTruthy();
  });

  describe('Public search, advanced filters and cascading locations', () => {
    let houseA = '';
    let houseB = '';
    let landC = '';
    let landD = '';
    let landE = '';
    let solarAmenityId = '';

    beforeAll(async () => {
      const solar = await prisma.amenity.create({
        data: { name: 'Zxq Solar Backup Unit', slug: 'zxq-solar-backup', isActive: true },
      });
      solarAmenityId = solar.id;
      const hillLand = await prisma.propertyCategory.create({
        data: { name: 'Zxq Hill Plot Category', slug: 'zxq-hill-plot', type: 'LAND', isActive: true },
      });

      const base = {
        description: 'Dedicated search integration fixture property description for filter verification.',
        sellerId,
        sellerContactName: 'Test Seller',
        sellerContactPhone: '9800000001',
        roadAccess: true,
        roadWidth: new Prisma.Decimal(20),
      };

      const a = await prisma.property.create({
        data: {
          ...base,
          title: 'Zxqtest alpha Kathmandu residence',
          slug: 'zxqtest-alpha-kathmandu-residence',
          categoryId: houseCategoryId,
          province: 'Bagmati', district: 'Kathmandu', municipality: 'Kathmandu Metropolitan City', address: 'Baneshwor',
          landmark: 'zxqfilter Near Pashupatinath Shrine',
          priceNpr: new Prisma.Decimal(10000000), areaValue: new Prisma.Decimal(1500), areaUnit: 'SQFT', areaSqft: new Prisma.Decimal(1500),
          status: 'APPROVED', isFeatured: true, viewCount: 50, publishedAt: new Date('2026-12-14T18:30:00.000Z'),
          houseDetail: { create: { bedrooms: 3, bathrooms: 2, parkingSpaces: 2, furnishingStatus: 'FURNISHED' } },
          amenities: { create: [{ amenityId }, { amenityId: solarAmenityId }] },
        },
      });
      houseA = a.id;

      const b = await prisma.property.create({
        data: {
          ...base,
          title: 'Zxqtest beta Pokhara residence',
          slug: 'zxqtest-beta-pokhara-residence',
          categoryId: houseCategoryId,
          province: 'Gandaki', district: 'Kaski', municipality: 'Pokhara Metropolitan City', address: 'Lakeside',
          landmark: 'zxqfilter Lakeside View',
          priceNpr: new Prisma.Decimal(20000000), areaValue: new Prisma.Decimal(3000), areaUnit: 'SQFT', areaSqft: new Prisma.Decimal(3000),
          status: 'APPROVED', isFeatured: false, viewCount: 500, publishedAt: new Date('2026-12-14T18:00:00.000Z'),
          houseDetail: { create: { bedrooms: 4, bathrooms: 3, parkingSpaces: 0, furnishingStatus: 'UNFURNISHED' } },
        },
      });
      houseB = b.id;

      const c = await prisma.property.create({
        data: {
          ...base,
          title: 'Zxqtest gamma Chitwan farmland',
          slug: 'zxqtest-gamma-chitwan-farmland',
          categoryId: landCategoryId,
          province: 'Bagmati', district: 'Chitwan', municipality: 'Bharatpur Metropolitan City', address: 'Rawatpur',
          landmark: 'zxqfilter East West Highway',
          priceNpr: new Prisma.Decimal(5000000), areaValue: new Prisma.Decimal(10000), areaUnit: 'SQFT', areaSqft: new Prisma.Decimal(10000),
          status: 'RESERVED', isFeatured: false, viewCount: 200, publishedAt: new Date('2026-12-20T06:00:00.000Z'),
          landDetail: { create: { landUseCategory: 'AGRICULTURAL', roadType: 'GRAVEL' } },
          amenities: { create: [{ amenityId: solarAmenityId }] },
        },
      });
      landC = c.id;

      const d = await prisma.property.create({
        data: {
          ...base,
          title: 'Zxqtest delta Chitwan plot',
          slug: 'zxqtest-delta-chitwan-plot',
          categoryId: landCategoryId,
          province: 'Bagmati', district: 'Chitwan', municipality: 'Ratnanagar Municipality', address: 'Riverside',
          landmark: 'zxqfilter Riverside Plot',
          priceNpr: new Prisma.Decimal(8000000), areaValue: new Prisma.Decimal(684.5), areaUnit: 'SQFT', areaSqft: new Prisma.Decimal(684.5),
          status: 'APPROVED', isFeatured: false, viewCount: 100, publishedAt: new Date('2026-12-21T06:00:00.000Z'),
          landDetail: { create: { landUseCategory: 'RESIDENTIAL', roadType: 'BLACKTOP' } },
          amenities: { create: [{ amenityId }] },
        },
      });
      landD = d.id;

      const e = await prisma.property.create({
        data: {
          ...base,
          title: 'Zxqtest epsilon riverbank plot',
          slug: 'zxqtest-epsilon-riverbank-plot',
          categoryId: hillLand.id,
          province: 'Gandaki', district: 'Nawalpur', municipality: 'Kawasoti Municipality', address: 'Trishuli corridor',
          landmark: 'zxqfilter Trishuli Bank',
          priceNpr: new Prisma.Decimal(3000000), areaValue: new Prisma.Decimal(500), areaUnit: 'SQFT', areaSqft: new Prisma.Decimal(500),
          status: 'SOLD', isFeatured: false, viewCount: 10, publishedAt: new Date('2026-11-01T06:00:00.000Z'),
          landDetail: { create: { landUseCategory: 'RESIDENTIAL', roadType: 'EARTH' } },
        },
      });
      landE = e.id;

      // Non-public draft carrying the same token must never appear in public results.
      await prisma.property.create({
        data: {
          ...base,
          title: 'Zxqtest hidden draft',
          slug: 'zxqtest-hidden-draft',
          categoryId: houseCategoryId,
          province: 'Bagmati', district: 'Kathmandu', municipality: 'Kathmandu Metropolitan City', address: 'Hidden lane',
          landmark: 'zxqfilter Secret Draft',
          priceNpr: new Prisma.Decimal(1000000), areaValue: new Prisma.Decimal(100), areaUnit: 'SQFT', areaSqft: new Prisma.Decimal(100),
          status: 'DRAFT', isFeatured: false, viewCount: 9999,
        },
      });
    });

    const searchIds = async (params: Record<string, string>) => {
      const res = await request(app).get('/api/v1/properties').query({ q: 'zxqfilter', limit: 48, ...params });
      expect(res.status).toBe(200);
      return { ids: (res.body.data as Array<{ id: string }>).map((p) => p.id), total: res.body.meta.total as number, raw: res };
    };

    it('applies type (case-insensitive) and category together without letting category bypass type', async () => {
      const lands = await searchIds({ type: 'land' });
      expect(lands.total).toBe(3);
      expect(new Set(lands.ids)).toEqual(new Set([landC, landD, landE]));

      const houses = await searchIds({ type: 'house' });
      expect(houses.total).toBe(2);
      expect(new Set(houses.ids)).toEqual(new Set([houseA, houseB]));

      // Mismatched category + locked type must return empty, never land bypassed into houses.
      const mismatch = await searchIds({ category: 'residential-land', type: 'HOUSE' });
      expect(mismatch.total).toBe(0);

      const match = await searchIds({ category: 'residential-land', type: 'LAND' });
      expect(match.total).toBe(2);
      expect(new Set(match.ids)).toEqual(new Set([landC, landD]));

      const customCat = await searchIds({ category: 'zxq-hill-plot', type: 'LAND' });
      expect(customCat.total).toBe(1);
      expect(customCat.ids[0]).toBe(landE);
    });

    it('searches keyword in landmark, province, district and category name', async () => {
      const byLandmark = await request(app).get('/api/v1/properties').query({ q: 'Pashupatinath' });
      expect(byLandmark.status).toBe(200);
      expect(byLandmark.body.meta.total).toBe(1);
      expect(byLandmark.body.data[0].id).toBe(houseA);

      // Category name keyword (title/landmark do not contain this phrase).
      const byCategoryName = await request(app).get('/api/v1/properties').query({ q: 'Zxq Hill Plot' });
      expect(byCategoryName.body.meta.total).toBe(1);
      expect(byCategoryName.body.data[0].id).toBe(landE);

      const byProvince = await searchIds({ province: 'Gandaki' });
      expect(new Set(byProvince.ids)).toEqual(new Set([houseB, landE]));

      const byProvinceText = await searchIds({ q: 'Gandaki' });
      expect(byProvinceText.ids).toEqual(expect.arrayContaining([houseB, landE]));
    });

    it('filters parking true and false (including amenity parking) and handles featured=false inclusively', async () => {
      const yes = await searchIds({ parking: 'true' });
      expect(new Set(yes.ids)).toEqual(new Set([houseA, landD]));

      const no = await searchIds({ parking: 'false' });
      expect(new Set(no.ids)).toEqual(new Set([houseB, landC, landE]));

      const featYes = await searchIds({ featured: 'true' });
      expect(featYes.ids).toEqual([houseA]);

      const featNo = await searchIds({ featured: 'false' });
      expect(featNo.total).toBe(5); // featured=false does not exclude featured listings
      expect(featNo.ids).toContain(houseA);
    });

    it('filters landUse, roadType and multi-amenity selections with AND semantics', async () => {
      const agri = await searchIds({ landUse: 'AGRICULTURAL' });
      expect(agri.ids).toEqual([landC]);

      const blacktop = await searchIds({ roadType: 'BLACKTOP' });
      expect(blacktop.ids).toEqual([landD]);

      const conflict = await searchIds({ landUse: 'AGRICULTURAL', roadType: 'BLACKTOP' });
      expect(conflict.total).toBe(0);

      const bothAmenities = await searchIds({ amenities: 'parking,zxq-solar-backup' });
      expect(bothAmenities.ids).toEqual([houseA]);

      const repeated = await request(app)
        .get('/api/v1/properties')
        .query('q=zxqfilter&amenities=parking&amenities=zxq-solar-backup');
      expect(repeated.status).toBe(200);
      expect(repeated.body.data.map((p: { id: string }) => p.id)).toEqual([houseA]);

      const oneAmenity = await searchIds({ amenities: 'zxq-solar-backup' });
      expect(new Set(oneAmenity.ids)).toEqual(new Set([houseA, landC]));
    });

    it('filters public listing status and never exposes non-public statuses or drafts', async () => {
      const reserved = await searchIds({ status: 'RESERVED' });
      expect(reserved.ids).toEqual([landC]);

      const sold = await searchIds({ status: 'sold' });
      expect(sold.ids).toEqual([landE]);

      const allPublic = await searchIds({});
      expect(allPublic.total).toBe(5);
      expect(new Set(allPublic.ids)).toEqual(new Set([houseA, houseB, landC, landD, landE]));

      const draftDetail = await request(app).get('/api/v1/properties/zxqtest-hidden-draft');
      expect(draftDetail.status).toBe(404);
    });

    it('sorts by most viewed (popular) deterministically', async () => {
      const popular = await searchIds({ sort: 'popular' });
      expect(popular.ids).toEqual([houseB, landC, landD, houseA, landE]);
    });

    it('applies listedAfter from Nepal midnight (UTC+05:45) rather than UTC midnight', async () => {
      const after = await searchIds({ listedAfter: '2026-12-15' });
      expect(new Set(after.ids)).toEqual(new Set([houseA, landC, landD]));
      expect(after.ids).not.toContain(houseB); // 2026-12-14T18:00Z is 23:45 NPT on Dec 14
    });

    it('rejects inverted ranges, non-numeric inputs, non-public statuses and invalid dates with 422', async () => {
      const cases: Array<Record<string, string>> = [
        { minPrice: '100000', maxPrice: '50000' },
        { minArea: '5000', maxArea: '100' },
        { minPrice: 'not-a-number' },
        { listedAfter: '2026-02-30' },
        { status: 'DRAFT' },
        { status: 'PENDING' },
      ];
      for (const params of cases) {
        const res = await request(app).get('/api/v1/properties').query(params);
        expect(res.status).toBe(422);
        expect(res.body.success).toBe(false);
      }
    });

    it('matches district aliases and returns cascading municipality suggestions via /properties/locations', async () => {
      const alias = await searchIds({ district: 'Nawalparasi West' });
      expect(alias.ids).toEqual([landE]);

      const aliasWithProvince = await searchIds({ province: 'Gandaki', district: 'Nawalparasi West' });
      expect(aliasWithProvince.ids).toEqual([landE]);

      const locAll = await request(app).get('/api/v1/properties/locations');
      expect(locAll.status).toBe(200);
      expect(locAll.body.data.provinces).toHaveLength(7);
      const allDistricts = Object.values(locAll.body.data.districtsByProvince as Record<string, string[]>).flat();
      expect(allDistricts).toHaveLength(77);
      expect(locAll.body.data.municipalities).toContain('Kathmandu Metropolitan City');
      expect(locAll.body.data.municipalities).toContain('Pokhara Metropolitan City');

      const locGandaki = await request(app).get('/api/v1/properties/locations').query({ province: 'Gandaki' });
      expect(locGandaki.body.data.municipalities).toContain('Pokhara Metropolitan City');
      expect(locGandaki.body.data.municipalities).toContain('Kawasoti Municipality');
      expect(locGandaki.body.data.municipalities).not.toContain('Kathmandu Metropolitan City');

      const locChitwan = await request(app).get('/api/v1/properties/locations').query({ province: 'Bagmati', district: 'Chitwan' });
      expect(locChitwan.body.data.municipalities).toEqual(
        expect.arrayContaining(['Bharatpur Metropolitan City', 'Ratnanagar Municipality']),
      );
      expect(locChitwan.body.data.municipalities).not.toContain('Kathmandu Metropolitan City');

      // Static route must not be swallowed by /properties/:slugOrId (returns 200, not 404).
      expect(locAll.status).toBe(200);
    });

    it('validates province/district pairs on listing create and update (canonicalizing aliases)', async () => {
      const bad = await sellerHttp.post('/api/v1/properties').send({
        title: 'Mismatched Province District Listing',
        description: 'Should be rejected because Kaski is not in Bagmati province.',
        categoryId: houseCategoryId,
        province: 'Bagmati', district: 'Kaski', municipality: 'Test Municipality', address: 'Test Street 1',
        priceNpr: 9000000, areaValue: 3, areaUnit: 'AANA',
        sellerContactName: 'Test Seller', sellerContactPhone: '9800000001',
      });
      expect(bad.status).toBe(422);
      expect(bad.body.errors[0].field).toBe('district');
      expect(bad.body.errors[0].message).toContain('Gandaki');

      const good = await sellerHttp.post('/api/v1/properties').send({
        title: 'Alias Canonicalized Kavre Listing',
        description: 'Verifies Kavre alias canonicalizes to Kavrepalanchok under Bagmati.',
        categoryId: houseCategoryId,
        province: 'bagmati', district: 'Kavre', municipality: 'Banepa Municipality', address: 'Banepa',
        priceNpr: 9000000, areaValue: 3, areaUnit: 'AANA',
        sellerContactName: 'Test Seller', sellerContactPhone: '9800000001',
      });
      expect(good.status).toBe(201);
      expect(good.body.data.province).toBe('Bagmati');
      expect(good.body.data.district).toBe('Kavrepalanchok');

      const partialBad = await sellerHttp.patch(`/api/v1/properties/${good.body.data.id}`).send({ province: 'Gandaki' });
      expect(partialBad.status).toBe(422);
      const partialGood = await sellerHttp.patch(`/api/v1/properties/${good.body.data.id}`).send({ province: 'Gandaki', district: 'Kaski' });
      expect(partialGood.status).toBe(200);
      expect(partialGood.body.data.district).toBe('Kaski');

      expect((await sellerHttp.delete(`/api/v1/properties/${good.body.data.id}`)).status).toBe(200);
    });

    it('validates profile province/district updates with partial-update inference and clearing', async () => {
      const districtOnly = await otherSellerHttp.patch('/api/v1/auth/profile').send({ district: 'Kaski' });
      expect(districtOnly.status).toBe(200);
      expect(districtOnly.body.data.user.profile.province).toBe('Gandaki');
      expect(districtOnly.body.data.user.profile.district).toBe('Kaski');

      const provinceOnly = await otherSellerHttp.patch('/api/v1/auth/profile').send({ province: 'Lumbini' });
      expect(provinceOnly.status).toBe(200);
      expect(provinceOnly.body.data.user.profile.province).toBe('Lumbini');
      expect(provinceOnly.body.data.user.profile.district).toBeNull();

      const bothMismatch = await otherSellerHttp.patch('/api/v1/auth/profile').send({ province: 'Bagmati', district: 'Mustang' });
      expect(bothMismatch.status).toBe(422);

      const bothGood = await otherSellerHttp.patch('/api/v1/auth/profile').send({ province: 'Lumbini', district: 'Rupandehi' });
      expect(bothGood.status).toBe(200);
      expect(bothGood.body.data.user.profile.province).toBe('Lumbini');
      expect(bothGood.body.data.user.profile.district).toBe('Rupandehi');
    });
  });
});
