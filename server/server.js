"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const http_1 = __importDefault(require("http"));
const app_1 = require("./app");
const env_1 = require("./config/env");
const prisma_1 = require("./config/prisma");
const socket_1 = require("./config/socket");
const server = http_1.default.createServer(app_1.app);
(0, socket_1.initSocket)(server);
async function start() {
    try {
        await prisma_1.prisma.$connect();
        console.log('[Sridi] MySQL connected via Prisma');
        server.listen(env_1.env.PORT, () => {
            console.log(`[Sridi] API listening on http://localhost:${env_1.env.PORT}/api/v1`);
        });
    }
    catch (error) {
        console.error('[Sridi] Failed to start server:', error);
        process.exit(1);
    }
}
start();
process.on('SIGINT', async () => {
    await prisma_1.prisma.$disconnect();
    server.close(() => process.exit(0));
});

