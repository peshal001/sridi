import http from 'http';
import { app } from './app';
import { env } from './config/env';
import { prisma } from './config/prisma';
import { initSocket } from './config/socket';

const server = http.createServer(app);
initSocket(server);

async function start() {
  try {
    await prisma.$connect();
    console.log('[Sridi] MySQL connected via Prisma');
    server.listen(env.PORT, () => {
      console.log(`[Sridi] API listening on http://localhost:${env.PORT}/api/v1`);
    });
  } catch (error) {
    console.error('[Sridi] Failed to start server:', error);
    process.exit(1);
  }
}

start();

process.on('SIGINT', async () => {
  await prisma.$disconnect();
  server.close(() => process.exit(0));
});
