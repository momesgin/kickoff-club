import { mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';

import { chromium } from '@playwright/test';

import { startApp } from './app.ts';
import { appLogPath, player, storageStatePath } from './player.ts';
import { signIn } from './session.ts';

/**
 * Before the tests: starts the app (to read the sign-in codes it prints), signs the player in
 * and keeps the session for every test. Returns the teardown that stops the app. In UI mode this
 * runs once, when the window opens, and the app keeps running until you close it.
 */
export default async function globalSetup() {
  const app = await startApp({ logFile: appLogPath });
  try {
    const browser = await chromium.launch();
    const context = await browser.newContext();
    await signIn(context, app, player);
    await mkdir(dirname(storageStatePath), { recursive: true });
    await context.storageState({ path: storageStatePath });
    await browser.close();
  } catch (error) {
    await app.stop();
    throw error;
  }
  return () => app.stop();
}
