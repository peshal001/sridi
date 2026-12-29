import path from 'node:path';
import { defineConfig } from 'vitest/config';

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL ?? 'mysql://root:@127.0.0.1:3306/sridi_test';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    testTimeout: 30000,
    hookTimeout: 120000,
    fileParallelism: false,
    globalSetup: ['./tests/globalSetup.ts'],
    env: {
      NODE_ENV: 'test',
      PORT: '8011',
      CLIENT_URL: 'http://localhost:3000,http://127.0.0.1:3000',
      DATABASE_URL: TEST_DATABASE_URL,
      JWT_ACCESS_SECRET: 'test-access-secret-key-at-least-16-chars',
      JWT_REFRESH_SECRET: 'test-refresh-secret-key-at-least-16-chars',
      JWT_ACCESS_EXPIRES_IN: '15m',
      JWT_REFRESH_EXPIRES_IN: '7d',
      PASSWORD_RESET_EXPIRES_IN: '30m',
      UPLOAD_DIR: path.resolve(__dirname, 'uploads-test'),
    },
  },
});
