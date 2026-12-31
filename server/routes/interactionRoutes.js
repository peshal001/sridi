"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const inter = __importStar(require("../controllers/interactionController"));
const auth_1 = require("../middleware/auth");
const validate_1 = require("../middleware/validate");
const schemas_1 = require("../validators/schemas");
const router = (0, express_1.Router)();
router.use(auth_1.requireAuth);
router.get('/favorites', inter.getFavorites);
router.post('/favorites/:propertyId', inter.toggleFavorite);
router.post('/inquiries', (0, auth_1.requireRole)('BUYER'), (0, validate_1.validate)(schemas_1.inquirySchema), inter.createInquiry);
router.get('/inquiries', inter.getInquiries);
router.patch('/inquiries/:id/status', (0, validate_1.validate)(schemas_1.inquiryStatusSchema), inter.updateInquiryStatus);
router.get('/conversations', inter.getConversations);
router.get('/conversations/:id/messages', inter.getConversationMessages);
router.post('/conversations/:id/messages', (0, validate_1.validate)(schemas_1.messageSchema), inter.sendMessage);
router.post('/conversations/:id/read', inter.markConversationRead);
router.get('/notifications', inter.getNotifications);
router.patch('/notifications/read-all', inter.markAllNotificationsRead);
router.patch('/notifications/:id/read', inter.markNotificationRead);
router.post('/reports', (0, validate_1.validate)(schemas_1.reportSchema), inter.createReport);
router.get('/reports/mine', inter.getMyReports);
router.get('/buyer/stats', inter.getBuyerStats);
exports.default = router;

