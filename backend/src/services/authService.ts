import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/errors';
import {
  hashToken,
  signAccessToken,
  signPasswordResetToken,
  signRefreshToken,
  verifyPasswordResetToken,
  verifyRefreshToken,
} from './tokenService';
import { sendEmail, passwordResetEmail } from './emailService';
import { env } from '../config/env';

const SALT_ROUNDS = 12;

export interface AuthUser {
  id: string;
  email: string;
  role: 'ADMIN' | 'SELLER' | 'BUYER';
  fullName: string;
  isActive: boolean;
  isSuspended: boolean;
  profile: any;
}

export function publicUser(user: AuthUser) {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    fullName: user.fullName ?? user.profile?.fullName ?? '',
    isSuspended: user.isSuspended,
    profile: user.profile,
  };
}

async function issueSession(userId: string, email: string, role: 'ADMIN' | 'SELLER' | 'BUYER') {
  const accessToken = signAccessToken({ sub: userId, email, role });
  const refresh = signRefreshToken(userId);
  await prisma.refreshToken.create({
    data: { userId, tokenHash: hashToken(refresh.token), expiresAt: refresh.expiresAt },
  });
  return { accessToken, refreshToken: refresh.token };
}

async function loadAuthUser(userId: string): Promise<AuthUser | null> {
  return prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    select: {
      id: true,
      email: true,
      role: true,
      isActive: true,
      isSuspended: true,
      profile: true,
    },
  }) as Promise<AuthUser | null>;
}

export async function registerUser(input: {
  email: string;
  password: string;
  fullName: string;
  role: 'BUYER' | 'SELLER';
  phone?: string;
}) {
  const existing = await prisma.user.findUnique({ where: { email: input.email }, select: { id: true } });
  if (existing) throw new AppError('An account with this email already exists', 409);

  const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);
  const user = await prisma.user.create({
    data: {
      email: input.email,
      passwordHash,
      role: input.role,
      profile: { create: { fullName: input.fullName, phone: input.phone } },
    },
    select: { id: true, email: true, role: true, isSuspended: true, profile: true },
  });

  const tokens = await issueSession(user.id, user.email, user.role);
  return { user: publicUser(user as AuthUser), tokens };
}

export async function loginUser(email: string, password: string) {
  const user = await prisma.user.findFirst({ where: { email, deletedAt: null } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new AppError('Invalid email or password', 401);
  }
  if (!user.isActive || user.isSuspended) {
    throw new AppError('This account is suspended. Please contact support.', 403);
  }
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  const tokens = await issueSession(user.id, user.email, user.role);
  const safe = await loadAuthUser(user.id);
  return { user: publicUser(safe!), tokens };
}

export async function refreshSession(refreshToken: string) {
  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw new AppError('Invalid or expired refresh token', 401);
  }
  const tokenHash = hashToken(refreshToken);
  const stored = await prisma.refreshToken.findUnique({ where: { tokenHash } });
  if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
    throw new AppError('Session has expired. Please sign in again.', 401);
  }
  const user = await loadAuthUser(payload.sub);
  if (!user || !user.isActive || user.isSuspended) {
    throw new AppError('Account is not active', 403);
  }
  await prisma.refreshToken.update({ where: { id: stored.id }, data: { revokedAt: new Date() } });
  const tokens = await issueSession(user.id, user.email, user.role);
  return { user: publicUser(user), tokens };
}

export async function logoutSession(refreshToken?: string) {
  if (refreshToken) {
    await prisma.refreshToken.updateMany({
      where: { tokenHash: hashToken(refreshToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}

export async function requestPasswordReset(email: string) {
  const user = await prisma.user.findFirst({ where: { email, deletedAt: null } });
  if (!user) return { delivered: false }; // Avoid account enumeration
  const token = signPasswordResetToken(user.id);
  await prisma.passwordResetToken.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + 30 * 60 * 1000),
    },
  });
  const resetUrl = `${env.CLIENT_URL}/reset-password?token=${token}`;
  const delivered = await sendEmail(email, 'Reset your Sridi password', passwordResetEmail(resetUrl));
  return { delivered, ...(env.NODE_ENV !== 'production' ? { devResetUrl: resetUrl } : {}) };
}

export async function resetPassword(token: string, newPassword: string) {
  let payload: { sub: string };
  try {
    payload = verifyPasswordResetToken(token);
  } catch {
    throw new AppError('Reset link is invalid or has expired', 400);
  }
  const stored = await prisma.passwordResetToken.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!stored || stored.usedAt || stored.expiresAt < new Date()) {
    throw new AppError('Reset link is invalid or has already been used', 400);
  }
  const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  await prisma.$transaction([
    prisma.user.update({ where: { id: payload.sub }, data: { passwordHash } }),
    prisma.passwordResetToken.update({ where: { id: stored.id }, data: { usedAt: new Date() } }),
    prisma.refreshToken.updateMany({ where: { userId: payload.sub }, data: { revokedAt: new Date() } }),
  ]);
}

export async function changePassword(userId: string, currentPassword: string, newPassword: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw new AppError('Current password is incorrect', 400);
  }
  const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  await prisma.user.update({ where: { id: userId }, data: { passwordHash } });
  await prisma.refreshToken.updateMany({ where: { userId }, data: { revokedAt: new Date() } });
}

export function generateResetTokenFallback(): string {
  return crypto.randomBytes(24).toString('hex');
}
