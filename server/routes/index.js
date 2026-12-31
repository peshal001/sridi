"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const authRoutes_1 = __importDefault(require("./authRoutes"));
const catalogRoutes_1 = __importDefault(require("./catalogRoutes"));
const propertyRoutes_1 = __importDefault(require("./propertyRoutes"));
const publicDetailRoutes_1 = __importDefault(require("./publicDetailRoutes"));
const interactionRoutes_1 = __importDefault(require("./interactionRoutes"));
const adminRoutes_1 = __importDefault(require("./adminRoutes"));
const response_1 = require("../utils/response");
const router = (0, express_1.Router)();
router.get('/health', (_req, res) => (0, response_1.sendSuccess)(res, { status: 'ok', service: 'sridi-api', version: '1.0.0' }));
router.use('/auth', authRoutes_1.default);
router.use('/', catalogRoutes_1.default);
router.use('/properties', propertyRoutes_1.default);
router.use('/', publicDetailRoutes_1.default);
router.use('/', interactionRoutes_1.default);
router.use('/admin', adminRoutes_1.default);
exports.default = router;

