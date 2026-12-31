"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.publicUser = publicUser;
exports.registerUser = registerUser;
exports.loginUser = loginUser;
exports.refreshSession = refreshSession;
exports.logoutSession = logoutSession;
exports.requestPasswordReset = requestPasswordReset;
exports.resetPassword = resetPassword;
exports.changePassword = changePassword;
exports.generateResetTokenFallback = generateResetTokenFallback;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const crypto_1 = __importDefault(require("crypto"));
const prisma_1 = require("../config/prisma");
const errors_1 = require("../utils/errors");
const tokenService_1 = require("./tokenService");
const emailService_1 = require("./emailService");
const env_1 = require("../config/env");
const SALT_ROUNDS = 12;
function publicUser(user) {
    return {
        id: user.id,
        email: user.email,
        role: user.role,
        fullName: user.fullName ?? user.profile?.fullName ?? '',
        isSuspended: user.isSuspended,
        profile: user.profile,
    };
}
async function issueSession(userId, email, role) {
    const accessToken = (0, tokenService_1.signAccessToken)({ sub: userId, email, role });
    const refresh = (0, tokenService_1.signRefreshToken)(userId);
    await prisma_1.prisma.refreshToken.create({
        data: { userId, tokenHash: (0, tokenService_1.hashToken)(refresh.token), expiresAt: refresh.expiresAt },
    });
    return { accessToken, refreshToken: refresh.token };
}
async function loadAuthUser(userId) {
    return prisma_1.prisma.user.findFirst({
        where: { id: userId, deletedAt: null },
        select: {
            id: true,
            email: true,
            role: true,
            isActive: true,
            isSuspended: true,
            profile: true,
        },
    });
}
async function registerUser(input) {
    const existing = await prisma_1.prisma.user.findUnique({ where: { email: input.email }, select: { id: true } });
    if (existing)
        throw new errors_1.AppError('An account with this email already exists', 409);
    const passwordHash = await bcryptjs_1.default.hash(input.password, SALT_ROUNDS);
    const user = await prisma_1.prisma.user.create({
        data: {
            email: input.email,
            passwordHash,
            role: input.role,
            profile: { create: { fullName: input.fullName, phone: input.phone } },
        },
        select: { id: true, email: true, role: true, isSuspended: true, profile: true },
    });
    const tokens = await issueSession(user.id, user.email, user.role);
    return { user: publicUser(user), tokens };
}
async function loginUser(email, password) {
    const user = await prisma_1.prisma.user.findFirst({ where: { email, deletedAt: null } });
    if (!user || !(await bcryptjs_1.default.compare(password, user.passwordHash))) {
        throw new errors_1.AppError('Invalid email or password', 401);
    }
    if (!user.isActive || user.isSuspended) {
        throw new errors_1.AppError('This account is suspended. Please contact support.', 403);
    }
    await prisma_1.prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    const tokens = await issueSession(user.id, user.email, user.role);
    const safe = await loadAuthUser(user.id);
    return { user: publicUser(safe), tokens };
}
async function refreshSession(refreshToken) {
    let payload;
    try {
        payload = (0, tokenService_1.verifyRefreshToken)(refreshToken);
    }
    catch {
        throw new errors_1.AppError('Invalid or expired refresh token', 401);
    }
    const tokenHash = (0, tokenService_1.hashToken)(refreshToken);
    const stored = await prisma_1.prisma.refreshToken.findUnique({ where: { tokenHash } });
    if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
        throw new errors_1.AppError('Session has expired. Please sign in again.', 401);
    }
    const user = await loadAuthUser(payload.sub);
    if (!user || !user.isActive || user.isSuspended) {
        throw new errors_1.AppError('Account is not active', 403);
    }
    await prisma_1.prisma.refreshToken.update({ where: { id: stored.id }, data: { revokedAt: new Date() } });
    const tokens = await issueSession(user.id, user.email, user.role);
    return { user: publicUser(user), tokens };
}
async function logoutSession(refreshToken) {
    if (refreshToken) {
        await prisma_1.prisma.refreshToken.updateMany({
            where: { tokenHash: (0, tokenService_1.hashToken)(refreshToken), revokedAt: null },
            data: { revokedAt: new Date() },
        });
    }
}
async function requestPasswordReset(email) {
    const user = await prisma_1.prisma.user.findFirst({ where: { email, deletedAt: null } });
    if (!user)
        return { delivered: false }; // Avoid account enumeration
    const token = (0, tokenService_1.signPasswordResetToken)(user.id);
    await prisma_1.prisma.passwordResetToken.create({
        data: {
            userId: user.id,
            tokenHash: (0, tokenService_1.hashToken)(token),
            expiresAt: new Date(Date.now() + 30 * 60 * 1000),
        },
    });
    const resetUrl = `${env_1.env.CLIENT_URL}/pages/reset-password.html?token=${token}`;
    const delivered = await (0, emailService_1.sendEmail)(email, 'Reset your Sridi password', (0, emailService_1.passwordResetEmail)(resetUrl));
    return { delivered, ...(env_1.env.NODE_ENV !== 'production' ? { devResetUrl: resetUrl } : {}) };
}
async function resetPassword(token, newPassword) {
    let payload;
    try {
        payload = (0, tokenService_1.verifyPasswordResetToken)(token);
    }
    catch {
        throw new errors_1.AppError('Reset link is invalid or has expired', 400);
    }
    const stored = await prisma_1.prisma.passwordResetToken.findUnique({ where: { tokenHash: (0, tokenService_1.hashToken)(token) } });
    if (!stored || stored.usedAt || stored.expiresAt < new Date()) {
        throw new errors_1.AppError('Reset link is invalid or has already been used', 400);
    }
    const passwordHash = await bcryptjs_1.default.hash(newPassword, SALT_ROUNDS);
    await prisma_1.prisma.$transaction([
        prisma_1.prisma.user.update({ where: { id: payload.sub }, data: { passwordHash } }),
        prisma_1.prisma.passwordResetToken.update({ where: { id: stored.id }, data: { usedAt: new Date() } }),
        prisma_1.prisma.refreshToken.updateMany({ where: { userId: payload.sub }, data: { revokedAt: new Date() } }),
    ]);
}
async function changePassword(userId, currentPassword, newPassword) {
    const user = await prisma_1.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!(await bcryptjs_1.default.compare(currentPassword, user.passwordHash))) {
        throw new errors_1.AppError('Current password is incorrect', 400);
    }
    const passwordHash = await bcryptjs_1.default.hash(newPassword, SALT_ROUNDS);
    await prisma_1.prisma.user.update({ where: { id: userId }, data: { passwordHash } });
    await prisma_1.prisma.refreshToken.updateMany({ where: { userId }, data: { revokedAt: new Date() } });
}
function generateResetTokenFallback() {
    return crypto_1.default.randomBytes(24).toString('hex');
}



