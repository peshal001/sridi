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
const admin = __importStar(require("../controllers/adminController"));
const auth_1 = require("../middleware/auth");
const validate_1 = require("../middleware/validate");
const schemas_1 = require("../validators/schemas");
const router = (0, express_1.Router)();
router.use(auth_1.requireAuth, (0, auth_1.requireRole)('ADMIN'));
router.get('/stats', admin.getDashboardStats);
router.get('/activity-logs', admin.getActivityLogs);
router.get('/settings', admin.getSettings);
router.patch('/settings', (0, validate_1.validate)(schemas_1.settingsSchema), admin.updateSettings);
router.get('/users', admin.getUsers);
router.patch('/users/:id/status', (0, validate_1.validate)(schemas_1.userStatusSchema), admin.setUserSuspension);
router.get('/properties', admin.getAllPropertiesAdmin);
router.get('/approvals', admin.getPendingQueue);
router.patch('/properties/:id/review', (0, validate_1.validate)(schemas_1.approvalSchema), admin.reviewProperty);
router.patch('/properties/:id/feature', (0, validate_1.validate)(schemas_1.featureSchema), admin.toggleFeatured);
router.post('/categories', (0, validate_1.validate)(schemas_1.categorySchema), admin.createCategory);
router.patch('/categories/:id', (0, validate_1.validate)(schemas_1.categorySchema.partial()), admin.updateCategory);
router.delete('/categories/:id', admin.deleteCategory);
router.post('/amenities', (0, validate_1.validate)(schemas_1.amenitySchema), admin.createAmenity);
router.patch('/amenities/:id', (0, validate_1.validate)(schemas_1.amenitySchema.partial()), admin.updateAmenity);
router.delete('/amenities/:id', admin.deleteAmenity);
router.get('/reports', admin.getReports);
router.patch('/reports/:id', (0, validate_1.validate)(schemas_1.reportReviewSchema), admin.reviewReport);
router.get('/inquiries', admin.getAllInquiries);
router.patch('/inquiries/:id/review', (0, validate_1.validate)(schemas_1.inquiryReviewSchema), admin.reviewInquiry);
exports.default = router;

