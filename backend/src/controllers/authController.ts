import { Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { asyncHandler, AppError } from '../utils/errors';
import { sendSuccess } from '../utils/response';
import { REFRESH_COOKIE, clearAuthCookies, setAccessCookie, setAuthCookies } from '../services/tokenService';
import {
  changePassword,
  loginUser,
  logoutSession,
  publicUser,
  refreshSession,
  registerUser,
  requestPasswordReset,
  resetPassword,
} from '../services/authService';

export const register = asyncHandler(async (req: Request, res: Response) => {
  const { user, tokens } = await registerUser(req.body);
  setAuthCookies(res, tokens.accessToken, tokens.refreshToken);
  return sendSuccess(res, { user }, 'Registration successful', 201);
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const { user, tokens } = await loginUser(req.body.email, req.body.password);
  setAuthCookies(res, tokens.accessToken, tokens.refreshToken);
  return sendSuccess(res, { user }, 'Signed in successfully');
});

export const refresh = asyncHandler(async (req: Request, res: Response) => {
  const token = req.cookies?.[REFRESH_COOKIE];
  if (!token) throw new AppError('No refresh token provided', 401);
  const { user, tokens } = await refreshSession(token);
  setAccessCookie(res, tokens.accessToken);
  // Rotate refresh cookie as well
  setAuthCookies(res, tokens.accessToken, tokens.refreshToken);
  return sendSuccess(res, { user }, 'Session refreshed');
});

export const logout = asyncHandler(async (req: Request, res: Response) => {
  await logoutSession(req.cookies?.[REFRESH_COOKIE]);
  clearAuthCookies(res);
  return sendSuccess(res, null, 'Signed out successfully');
});

export const me = asyncHandler(async (req: Request, res: Response) => {
  const user = await prisma.user.findFirst({
    where: { id: req.user!.id, deletedAt: null },
    select: {
      id: true,
      email: true,
      role: true,
      isSuspended: true,
      lastLoginAt: true,
      createdAt: true,
      profile: true,
    },
  });
  if (!user) throw new AppError('Account not found', 404);
  return sendSuccess(res, { user: publicUser(user as any) });
});

export const forgotPassword = asyncHandler(async (req: Request, res: Response) => {
  const result = await requestPasswordReset(req.body.email);
  return sendSuccess(res, result, 'If an account exists, a password reset link has been created');
});

export const reset = asyncHandler(async (req: Request, res: Response) => {
  await resetPassword(req.body.token, req.body.password);
  return sendSuccess(res, null, 'Password has been reset. You can now sign in.');
});

export const changeOwnPassword = asyncHandler(async (req: Request, res: Response) => {
  await changePassword(req.user!.id, req.body.currentPassword, req.body.newPassword);
  clearAuthCookies(res);
  return sendSuccess(res, null, 'Password changed. Please sign in again.');
});
