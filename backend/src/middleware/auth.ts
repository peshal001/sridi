import { Request, Response, NextFunction } from 'express';
import { Role } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/errors';
import { ACCESS_COOKIE, AccessTokenPayload, verifyAccessToken } from '../services/tokenService';

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        role: Role;
        isActive: boolean;
        isSuspended: boolean;
      };
    }
  }
}

function extractAccessToken(req: Request): string | undefined {
  if (req.cookies?.[ACCESS_COOKIE]) return req.cookies[ACCESS_COOKIE];
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice(7);
  return undefined;
}

async function resolveUser(payload: AccessTokenPayload) {
  const user = await prisma.user.findFirst({
    where: { id: payload.sub, deletedAt: null },
    select: { id: true, email: true, role: true, isActive: true, isSuspended: true },
  });
  return user;
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = extractAccessToken(req);
    if (token) {
      const payload = verifyAccessToken(token);
      const user = await resolveUser(payload);
      if (user && user.isActive && !user.isSuspended) req.user = user;
    }
    next();
  } catch {
    next();
  }
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = extractAccessToken(req);
    if (!token) throw new AppError('Authentication required', 401);
    let payload: AccessTokenPayload;
    try {
      payload = verifyAccessToken(token);
    } catch {
      throw new AppError('Session expired. Please refresh your session.', 401);
    }
    const user = await resolveUser(payload);
    if (!user) throw new AppError('Account not found', 401);
    if (!user.isActive || user.isSuspended) {
      throw new AppError('Your account has been suspended. Contact support.', 403);
    }
    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(new AppError('Authentication required', 401));
    if (!roles.includes(req.user.role)) {
      return next(new AppError('You do not have permission to perform this action', 403));
    }
    next();
  };
}
