import { existsSync } from 'node:fs';

import { defineConfig, devices } from '@playwright/test';

import { storageStatePath } from './e2e/player.ts';

import type { DemoOptions } from './e2e/fixtures.ts';

// The same .env as the app, for the tests that read the local database. Set variables win.
const rootEnv = new URL('../../.env', import.meta.url);
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

// A big phone, as tall as the whole screen (a device's own viewport leaves room for the browser's
// bars). Still under the 48rem width where the wide layout starts.
const phone = {
  ...devices['iPhone 15 Pro Max'],
  viewport: { width: 430, height: 932 },
  browserName: 'chromium' as const,
};

/**
 * End-to-end tests (#579). Two projects run the same tests: `e2e` at full speed, and `demo`
 * slowed down, with a circle on each tap and a video of each test. `pnpm e2e:ui` opens
 * Playwright's UI mode, where you pick the project, the test and run it.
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
    { name: 'e2e', use: { ...phone } },
    {
      name: 'demo',
      // Slow on purpose: pauses add up to about a minute a scene.
      timeout: 180_000,
      use: {
        ...phone,
        demo: true,
        // The page's own size: a bigger video doesn't scale the page up, it adds grey around it.
        video: { mode: 'on', size: phone.viewport },
      },
    },
  ],
});
