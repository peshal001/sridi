"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.optionalAuth = optionalAuth;
exports.requireAuth = requireAuth;
exports.requireRole = requireRole;
const prisma_1 = require("../config/prisma");
const errors_1 = require("../utils/errors");
const tokenService_1 = require("../services/tokenService");
function extractAccessToken(req) {
    if (req.cookies?.[tokenService_1.ACCESS_COOKIE])
        return req.cookies[tokenService_1.ACCESS_COOKIE];
    const header = req.headers.authorization;
    if (header?.startsWith('Bearer '))
        return header.slice(7);
    return undefined;
}
async function resolveUser(payload) {
    const user = await prisma_1.prisma.user.findFirst({
        where: { id: payload.sub, deletedAt: null },
        select: { id: true, email: true, role: true, isActive: true, isSuspended: true },
    });
    return user;
}
async function optionalAuth(req, _res, next) {
    try {
        const token = extractAccessToken(req);
        if (token) {
            const payload = (0, tokenService_1.verifyAccessToken)(token);
            const user = await resolveUser(payload);
            if (user && user.isActive && !user.isSuspended)
                req.user = user;
        }
        next();
    }
    catch {
        next();
    }
}
async function requireAuth(req, _res, next) {
    try {
        const token = extractAccessToken(req);
        if (!token)
            throw new errors_1.AppError('Authentication required', 401);
        let payload;
        try {
            payload = (0, tokenService_1.verifyAccessToken)(token);
        }
        catch {
            throw new errors_1.AppError('Session expired. Please refresh your session.', 401);
        }
        const user = await resolveUser(payload);
        if (!user)
            throw new errors_1.AppError('Account not found', 401);
        if (!user.isActive || user.isSuspended) {
            throw new errors_1.AppError('Your account has been suspended. Contact support.', 403);
        }
        req.user = user;
        next();
    }
    catch (error) {
        next(error);
    }
}
function requireRole(...roles) {
    return (req, _res, next) => {
        if (!req.user)
            return next(new errors_1.AppError('Authentication required', 401));
        if (!roles.includes(req.user.role)) {
            return next(new errors_1.AppError('You do not have permission to perform this action', 403));
        }
        next();
    };
}

