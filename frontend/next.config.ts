import type { NextConfig } from 'next';

type RemotePattern = NonNullable<NonNullable<NextConfig['images']>['remotePatterns']>[number];

const remotePatterns: RemotePattern[] = [
  { protocol: 'http', hostname: 'localhost', port: '8000', pathname: '/uploads/**' },
  { protocol: 'http', hostname: '127.0.0.1', port: '8000', pathname: '/uploads/**' },
];

const extraUploadUrl = process.env.NEXT_PUBLIC_UPLOAD_URL;
if (extraUploadUrl) {
  try {
    const parsed = new URL(extraUploadUrl);
    remotePatterns.push({
      protocol: parsed.protocol === 'https:' ? 'https' : 'http',
      hostname: parsed.hostname,
      ...(parsed.port ? { port: parsed.port } : {}),
      pathname: '/uploads/**',
    });
  } catch {
    // Ignore malformed optional override; static defaults above still apply.
  }
}

const nextConfig: NextConfig = {
  images: {
    remotePatterns,
  },
};

export default nextConfig;
