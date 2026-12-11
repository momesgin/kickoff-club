import 'server-only';

import { env } from '../../env.ts';

import type { AppVersion } from './version.ts';

/**
 * The running version. `APP_VERSION` is written into the build by `next.config.ts` from the root
 * `package.json`; the commit comes from the host at run time.
 */
export const appVersion = (): AppVersion => ({
  version: process.env.APP_VERSION ?? '0.0.0',
  commit: env().VERCEL_GIT_COMMIT_SHA,
});
