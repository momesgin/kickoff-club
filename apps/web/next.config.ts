import { staticSecurityHeaders } from './src/lib/security/headers.ts';

import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Don't advertise the framework in an X-Powered-By header.
  poweredByHeader: false,
  reactStrictMode: true,
  // Workspace packages ship TypeScript source; Next compiles them with the app.
  transpilePackages: ['@kickoff/core', '@kickoff/db', '@kickoff/tokens', '@kickoff/ui'],
  typedRoutes: true,
  headers() {
    return Promise.resolve([{ source: '/:path*', headers: [...staticSecurityHeaders] }]);
  },
};

export default nextConfig;
