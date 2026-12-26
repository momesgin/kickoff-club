import { existsSync } from 'node:fs';

import { defineConfig, devices } from '@playwright/test';

import { storageStatePath } from './e2e/player.ts';

import type { DemoOptions } from './e2e/fixtures.ts';

// The same .env as the app, for the tests that read the local database. Set variables win.
const rootEnv = new URL('../../.env', import.meta.url);
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

// A big phone, a little taller than a device's own viewport (which leaves room for the browser's
// bars). Still under the 48rem width where the wide layout starts.
const phone = {
  ...devices['iPhone 15 Pro Max'],
  viewport: { width: 430, height: 800 },
  browserName: 'chromium' as const,
};

/** The LinkedIn and README videos, which chain the scenes; the other projects run each on its own. */
const videos = '*.video.e2e.ts';

/**
 * End-to-end tests (#579), on a phone. The `e2e` project runs each scene at full speed. The `demo`
 * project runs them slowed down, with a circle on each tap and a video. The `videos` project makes
 * the two finished videos, with the app in a phone frame and words around it (`*.video.e2e.ts`).
 * `pnpm e2e:ui` opens Playwright's UI mode, where you pick the project and the test, and run it.
 */
export default defineConfig<DemoOptions>({
  testDir: './e2e',
  testMatch: '*.e2e.ts',
  outputDir: './e2e/test-results',
  // The tests share one player and one database, so one at a time.
  workers: 1,
  fullyParallel: false,
  reporter: [['list'], ['html', { outputFolder: './e2e/report', open: 'never' }]],
  globalSetup: './e2e/global-setup.ts',
  use: {
    baseURL: 'http://localhost:3000',
    storageState: storageStatePath,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'e2e', testIgnore: videos, use: { ...phone } },
    {
      name: 'demo',
      // League search stays out of the demos; the e2e project still tests it.
      testIgnore: ['find-a-league.e2e.ts', videos],
      // Slow on purpose: the pauses add up to about a minute a scene.
      timeout: 180_000,
      use: {
        ...phone,
        demo: true,
        pace: Number(process.env.DEMO_PACE ?? '1.3'),
        // The page's own size: a bigger video doesn't scale the page up, it adds grey around it.
        video: { mode: 'on', size: phone.viewport },
      },
    },
    {
      name: 'videos',
      testMatch: videos,
      timeout: 600_000,
      // Each video sets its own page size, and records itself (see e2e/recorder.ts).
      use: {
        ...phone,
        deviceScaleFactor: 1,
        demo: true,
        trace: 'off',
        // e2e/stage.ts serves the app's pages with changed headers. Chromium then no longer knows
        // that they come from this computer, and asks before they may talk to the dev server.
        permissions: ['local-network-access'],
      },
    },
  ],
});
