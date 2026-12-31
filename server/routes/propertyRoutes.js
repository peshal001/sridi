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
const props = __importStar(require("../controllers/propertyController"));
const auth_1 = require("../middleware/auth");
const upload_1 = require("../middleware/upload");
const validate_1 = require("../middleware/validate");
const schemas_1 = require("../validators/schemas");
const router = (0, express_1.Router)();
router.get('/mine', auth_1.requireAuth, (0, auth_1.requireRole)('SELLER', 'ADMIN'), props.getMyProperties);
router.get('/seller/stats', auth_1.requireAuth, (0, auth_1.requireRole)('SELLER', 'ADMIN'), props.getSellerStatistics);
router.post('/', auth_1.requireAuth, (0, auth_1.requireRole)('SELLER', 'ADMIN'), upload_1.uploadImagesHandler, (0, validate_1.validate)(schemas_1.createPropertySchema), props.createProperty);
router.patch('/:id', auth_1.requireAuth, (0, auth_1.requireRole)('SELLER', 'ADMIN'), upload_1.uploadImagesHandler, (0, validate_1.validate)(schemas_1.updatePropertySchema), props.updateProperty);
router.delete('/:id', auth_1.requireAuth, (0, auth_1.requireRole)('SELLER', 'ADMIN'), props.deleteProperty);
router.post('/:id/submit', auth_1.requireAuth, (0, auth_1.requireRole)('SELLER', 'ADMIN'), props.submitProperty);
router.patch('/:id/status', auth_1.requireAuth, (0, auth_1.requireRole)('SELLER', 'ADMIN'), (0, validate_1.validate)(schemas_1.statusUpdateSchema), props.updateListingStatus);
router.put('/:id/images/order', auth_1.requireAuth, (0, auth_1.requireRole)('SELLER', 'ADMIN'), (0, validate_1.validate)(schemas_1.imageOrderSchema), props.reorderImages);
router.delete('/:id/images/:imageId', auth_1.requireAuth, (0, auth_1.requireRole)('SELLER', 'ADMIN'), props.deletePropertyImage);
exports.default = router;

