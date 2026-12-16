import { existsSync, readFileSync } from 'node:fs';

import { redirects } from './src/lib/routes/redirects.ts';
import { staticSecurityHeaders } from './src/lib/security/headers.ts';

import type { NextConfig } from 'next';

// One .env for the whole repo, at the root (Next.js itself only looks in apps/web). Variables
// already set, for example by Vercel, win.
const rootEnv = new URL('../../.env', import.meta.url);
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

// The release number lives in the root package.json (release-please bumps it). Read it once at
// build time and write it into the bundle, so the app can say which version it runs.
const rootPackage: unknown = JSON.parse(
  readFileSync(new URL('../../package.json', import.meta.url), 'utf8'),
);
const appVersion =
  typeof rootPackage === 'object' &&
  rootPackage !== null &&
  'version' in rootPackage &&
  typeof rootPackage.version === 'string'
    ? rootPackage.version
    : '0.0.0';

const nextConfig: NextConfig = {
  env: { APP_VERSION: appVersion },
  // Don't advertise the framework in an X-Powered-By header.
  poweredByHeader: false,
  reactStrictMode: true,
  // Workspace packages ship TypeScript source; Next compiles them with the app.
  transpilePackages: [
    '@kickoff/agent',
    '@kickoff/core',
    '@kickoff/db',
    '@kickoff/fixtures',
    '@kickoff/import',
    '@kickoff/mcp-server',
    '@kickoff/pool-actions',
    '@kickoff/tokens',
    '@kickoff/ui',
  ],
  typedRoutes: true,
  experimental: {
    // Screenshots for the history import go up through a server action, one per call; the
    // default limit (1 MB) is smaller than many phone screenshots. Checked again in the action.
    serverActions: { bodySizeLimit: '4mb' },
  },
  redirects() {
    return Promise.resolve([...redirects]);
  },
  headers() {
    return Promise.resolve([{ source: '/:path*', headers: [...staticSecurityHeaders] }]);
  },
};

export default nextConfig;
