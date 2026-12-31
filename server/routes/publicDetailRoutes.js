"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const propertyController_1 = require("../controllers/propertyController");
const auth_1 = require("../middleware/auth");
const router = (0, express_1.Router)();
router.get('/properties/:slugOrId', auth_1.optionalAuth, propertyController_1.getPropertyBySlugOrId);
exports.default = router;

