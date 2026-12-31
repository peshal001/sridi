"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.changeOwnPassword = exports.reset = exports.forgotPassword = exports.me = exports.logout = exports.refresh = exports.login = exports.register = void 0;
const prisma_1 = require("../config/prisma");
const errors_1 = require("../utils/errors");
const response_1 = require("../utils/response");
const tokenService_1 = require("../services/tokenService");
const authService_1 = require("../services/authService");
exports.register = (0, errors_1.asyncHandler)(async (req, res) => {
    const { user, tokens } = await (0, authService_1.registerUser)(req.body);
    (0, tokenService_1.setAuthCookies)(res, tokens.accessToken, tokens.refreshToken);
    return (0, response_1.sendSuccess)(res, { user }, 'Registration successful', 201);
});
exports.login = (0, errors_1.asyncHandler)(async (req, res) => {
    const { user, tokens } = await (0, authService_1.loginUser)(req.body.email, req.body.password);
    (0, tokenService_1.setAuthCookies)(res, tokens.accessToken, tokens.refreshToken);
    return (0, response_1.sendSuccess)(res, { user }, 'Signed in successfully');
});
exports.refresh = (0, errors_1.asyncHandler)(async (req, res) => {
    const token = req.cookies?.[tokenService_1.REFRESH_COOKIE];
    if (!token)
        throw new errors_1.AppError('No refresh token provided', 401);
    const { user, tokens } = await (0, authService_1.refreshSession)(token);
    (0, tokenService_1.setAccessCookie)(res, tokens.accessToken);
    // Rotate refresh cookie as well
    (0, tokenService_1.setAuthCookies)(res, tokens.accessToken, tokens.refreshToken);
    return (0, response_1.sendSuccess)(res, { user }, 'Session refreshed');
});
exports.logout = (0, errors_1.asyncHandler)(async (req, res) => {
    await (0, authService_1.logoutSession)(req.cookies?.[tokenService_1.REFRESH_COOKIE]);
    (0, tokenService_1.clearAuthCookies)(res);
    return (0, response_1.sendSuccess)(res, null, 'Signed out successfully');
});
exports.me = (0, errors_1.asyncHandler)(async (req, res) => {
    const user = await prisma_1.prisma.user.findFirst({
        where: { id: req.user.id, deletedAt: null },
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
    if (!user)
        throw new errors_1.AppError('Account not found', 404);
    return (0, response_1.sendSuccess)(res, { user: (0, authService_1.publicUser)(user) });
});
exports.forgotPassword = (0, errors_1.asyncHandler)(async (req, res) => {
    const result = await (0, authService_1.requestPasswordReset)(req.body.email);
    return (0, response_1.sendSuccess)(res, result, 'If an account exists, a password reset link has been created');
});
exports.reset = (0, errors_1.asyncHandler)(async (req, res) => {
    await (0, authService_1.resetPassword)(req.body.token, req.body.password);
    return (0, response_1.sendSuccess)(res, null, 'Password has been reset. You can now sign in.');
});
exports.changeOwnPassword = (0, errors_1.asyncHandler)(async (req, res) => {
    await (0, authService_1.changePassword)(req.user.id, req.body.currentPassword, req.body.newPassword);
    (0, tokenService_1.clearAuthCookies)(res);
    return (0, response_1.sendSuccess)(res, null, 'Password changed. Please sign in again.');
});

