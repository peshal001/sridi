"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.REFRESH_COOKIE = exports.ACCESS_COOKIE = void 0;
exports.hashToken = hashToken;
exports.signAccessToken = signAccessToken;
exports.signRefreshToken = signRefreshToken;
exports.signPasswordResetToken = signPasswordResetToken;
exports.verifyAccessToken = verifyAccessToken;
exports.verifyRefreshToken = verifyRefreshToken;
exports.verifyPasswordResetToken = verifyPasswordResetToken;
exports.setAuthCookies = setAuthCookies;
exports.setAccessCookie = setAccessCookie;
exports.clearAuthCookies = clearAuthCookies;
const crypto_1 = __importDefault(require("crypto"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const env_1 = require("../config/env");
exports.ACCESS_COOKIE = 'sridi_access';
exports.REFRESH_COOKIE = 'sridi_refresh';
const cookieOptions = (maxAgeMs) => ({
    httpOnly: true,
    secure: env_1.isProduction,
    sameSite: 'lax',
    path: '/',
    maxAge: maxAgeMs,
});
function hashToken(token) {
    return crypto_1.default.createHash('sha256').update(token).digest('hex');
}
function signAccessToken(payload) {
    return jsonwebtoken_1.default.sign({ ...payload, type: 'access' }, env_1.env.JWT_ACCESS_SECRET, {
        expiresIn: env_1.env.JWT_ACCESS_EXPIRES_IN,
    });
}
function signRefreshToken(userId) {
    const jti = crypto_1.default.randomUUID();
    const token = jsonwebtoken_1.default.sign({ sub: userId, type: 'refresh', jti }, env_1.env.JWT_REFRESH_SECRET, {
        expiresIn: env_1.env.JWT_REFRESH_EXPIRES_IN,
    });
    const decoded = jsonwebtoken_1.default.decode(token);
    return { token, jti, expiresAt: new Date(decoded.exp * 1000) };
}
function signPasswordResetToken(userId) {
    return jsonwebtoken_1.default.sign({ sub: userId, type: 'password_reset' }, env_1.env.JWT_ACCESS_SECRET, {
        expiresIn: env_1.env.PASSWORD_RESET_EXPIRES_IN,
    });
}
function verifyAccessToken(token) {
    const payload = jsonwebtoken_1.default.verify(token, env_1.env.JWT_ACCESS_SECRET);
    if (payload.type !== 'access')
        throw new Error('Invalid access token');
    return payload;
}
function verifyRefreshToken(token) {
    const payload = jsonwebtoken_1.default.verify(token, env_1.env.JWT_REFRESH_SECRET);
    if (payload.type !== 'refresh')
        throw new Error('Invalid refresh token');
    return payload;
}
function verifyPasswordResetToken(token) {
    const payload = jsonwebtoken_1.default.verify(token, env_1.env.JWT_ACCESS_SECRET);
    if (payload.type !== 'password_reset')
        throw new Error('Invalid reset token');
    return { sub: payload.sub };
}
function setAuthCookies(res, accessToken, refreshToken) {
    const accessMs = msToMilliseconds(env_1.env.JWT_ACCESS_EXPIRES_IN);
    const refreshMs = msToMilliseconds(env_1.env.JWT_REFRESH_EXPIRES_IN);
    res.cookie(exports.ACCESS_COOKIE, accessToken, cookieOptions(accessMs));
    res.cookie(exports.REFRESH_COOKIE, refreshToken, cookieOptions(refreshMs));
}
function setAccessCookie(res, accessToken) {
    res.cookie(exports.ACCESS_COOKIE, accessToken, cookieOptions(msToMilliseconds(env_1.env.JWT_ACCESS_EXPIRES_IN)));
}
function clearAuthCookies(res) {
    res.clearCookie(exports.ACCESS_COOKIE, { path: '/' });
    res.clearCookie(exports.REFRESH_COOKIE, { path: '/' });
}
function msToMilliseconds(value) {
    const match = /^(\d+)([smhd])$/.exec(value);
    if (!match)
        return 15 * 60 * 1000;
    const n = Number(match[1]);
    const multiplier = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
    return n * multiplier[match[2]];
}

