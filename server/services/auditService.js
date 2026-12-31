"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.logAdminAction = logAdminAction;
const prisma_1 = require("../config/prisma");
async function logAdminAction(entry) {
    return prisma_1.prisma.adminActivityLog.create({
        data: {
            ...entry,
            metadata: entry.metadata ? entry.metadata : undefined,
        },
    });
}

