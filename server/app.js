"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.app = void 0;
exports.createApp = createApp;
const express_1 = __importDefault(require("express"));
const helmet_1 = __importDefault(require("helmet"));
const cors_1 = __importDefault(require("cors"));
const cookie_parser_1 = __importDefault(require("cookie-parser"));
const path_1 = __importDefault(require("path"));
const env_1 = require("./config/env");
const security_1 = require("./middleware/security");
const error_1 = require("./middleware/error");
const upload_1 = require("./middleware/upload");
const routes_1 = __importDefault(require("./routes"));
function sanitize(value) {
    if (typeof value === 'string') {
        return value.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '').trim();
    }
    if (Array.isArray(value))
        return value.map(sanitize);
    if (value && typeof value === 'object') {
        const out = {};
        for (const [k, v] of Object.entries(value))
            out[k] = sanitize(v);
        return out;
    }
    return value;
}
function createApp() {
    const app = (0, express_1.default)();
    app.set('trust proxy', 1);
    app.use((0, helmet_1.default)({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
    app.use((0, cors_1.default)({ origin: env_1.clientOrigins, credentials: true }));
    app.use((0, cookie_parser_1.default)());
    app.use(express_1.default.json({ limit: '1mb' }));
    app.use(express_1.default.urlencoded({ extended: true, limit: '1mb' }));
    app.use((req, _res, next) => {
        if (req.body && typeof req.body === 'object')
            req.body = sanitize(req.body);
        next();
    });
    // Keep static pages and assets out of the API quota. The browser loads
    // these files on every visit; only versioned API calls should be counted.
    app.use('/api/v1', security_1.apiRateLimiter);
    app.use(express_1.default.static(path_1.default.resolve(__dirname, '../public')));
    app.use('/uploads', express_1.default.static(upload_1.UPLOAD_DIR, { maxAge: '7d' }));
    app.use('/api/v1', routes_1.default);
    app.use(error_1.notFoundHandler);
    app.use(error_1.errorHandler);
    return app;
}
exports.app = createApp();

