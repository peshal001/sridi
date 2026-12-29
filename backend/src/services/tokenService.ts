import crypto from 'crypto';
import jwt, { SignOptions } from 'jsonwebtoken';
import { Response } from 'express';
import { env, isProduction } from '../config/env';

export interface AccessTokenPayload {
  sub: string;
  role: 'ADMIN' | 'SELLER' | 'BUYER';
  email: string;
  type: 'access';
}

export interface RefreshTokenPayload {
  sub: string;
  type: 'refresh';
  jti: string;
}

export const ACCESS_COOKIE = 'sridi_access';
export const REFRESH_COOKIE = 'sridi_refresh';

const cookieOptions = (maxAgeMs: number) => ({
  httpOnly: true,
  secure: isProduction,
  sameSite: 'lax' as const,
  path: '/',
  maxAge: maxAgeMs,
});

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function signAccessToken(payload: Omit<AccessTokenPayload, 'type'>): string {
  return jwt.sign({ ...payload, type: 'access' }, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN,
  } as SignOptions);
}

export function signRefreshToken(userId: string): { token: string; jti: string; expiresAt: Date } {
  const jti = crypto.randomUUID();
  const token = jwt.sign({ sub: userId, type: 'refresh', jti }, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN,
  } as SignOptions);
  const decoded = jwt.decode(token) as { exp: number };
  return { token, jti, expiresAt: new Date(decoded.exp * 1000) };
}

export function signPasswordResetToken(userId: string): string {
  return jwt.sign({ sub: userId, type: 'password_reset' }, env.JWT_ACCESS_SECRET, {
    expiresIn: env.PASSWORD_RESET_EXPIRES_IN,
  } as SignOptions);
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload;
  if (payload.type !== 'access') throw new Error('Invalid access token');
  return payload;
}

export function verifyRefreshToken(token: string): RefreshTokenPayload {
  const payload = jwt.verify(token, env.JWT_REFRESH_SECRET) as RefreshTokenPayload;
  if (payload.type !== 'refresh') throw new Error('Invalid refresh token');
  return payload;
}

export function verifyPasswordResetToken(token: string): { sub: string } {
  const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as { sub: string; type: string };
  if (payload.type !== 'password_reset') throw new Error('Invalid reset token');
  return { sub: payload.sub };
}

export function setAuthCookies(res: Response, accessToken: string, refreshToken: string): void {
  const accessMs = msToMilliseconds(env.JWT_ACCESS_EXPIRES_IN);
  const refreshMs = msToMilliseconds(env.JWT_REFRESH_EXPIRES_IN);
  res.cookie(ACCESS_COOKIE, accessToken, cookieOptions(accessMs));
  res.cookie(REFRESH_COOKIE, refreshToken, cookieOptions(refreshMs));
}

export function setAccessCookie(res: Response, accessToken: string): void {
  res.cookie(ACCESS_COOKIE, accessToken, cookieOptions(msToMilliseconds(env.JWT_ACCESS_EXPIRES_IN)));
}

export function clearAuthCookies(res: Response): void {
  res.clearCookie(ACCESS_COOKIE, { path: '/' });
  res.clearCookie(REFRESH_COOKIE, { path: '/' });
}

function msToMilliseconds(value: string): number {
  const match = /^(\d+)([smhd])$/.exec(value);
  if (!match) return 15 * 60 * 1000;
  const n = Number(match[1]);
  const multiplier: Record<string, number> = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
  return n * multiplier[match[2]];
}
