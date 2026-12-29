import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export default function globalSetup() {
  const shellUrl = process.env.DATABASE_URL;
  const databaseUrl = process.env.TEST_DATABASE_URL
    ?? (shellUrl && shellUrl.includes('/sridi_test') ? shellUrl : 'mysql://root:@127.0.0.1:3306/sridi_test');
  if (!databaseUrl.includes('/sridi_test')) {
    throw new Error(`Refusing to run tests against non-test database: ${databaseUrl}`);
  }
  execSync('npx prisma db push --skip-generate', {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: databaseUrl, NODE_ENV: 'test' },
  });

  // Start every test run with a clean isolated upload directory (never touches dev uploads).
  const uploadDir = path.resolve(process.env.UPLOAD_DIR ?? path.join(__dirname, '..', 'uploads-test'));
  if (path.basename(uploadDir) !== 'uploads-test') {
    throw new Error(`Refusing to clean non-test upload directory: ${uploadDir}`);
  }
  fs.rmSync(uploadDir, { recursive: true, force: true });
  fs.mkdirSync(uploadDir, { recursive: true });
}
