import { mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';

import { chromium } from '@playwright/test';

import { startApp } from './app.ts';
import { appLogPath, player, storageStatePath } from './player.ts';
import { signIn } from './session.ts';

import type { BrowserContext } from '@playwright/test';

/**
 * Opens every page the scenes use once, so the dev server has built them before the tests run.
 * Otherwise the first visit to each page waits seconds for the build, in the videos too.
 */
const warmUp = async (context: BrowserContext, url: string) => {
  // Signed out, without the browser: the landing and code pages.
  for (const path of ['/', '/sign-in', '/sign-in/code']) await fetch(`${url}${path}`);
  const page = await context.newPage();
  for (const path of ['/picks', '/results', '/results/1', '/leagues?search=1', '/leagues/new']) {
    await page.goto(path);
  }
  await page.goto('/leagues');
  const tables = await page
    .locator('a[href^="/leagues/"][href$="/table"]')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''));
  const first = tables.find(Boolean);
  if (first) {
    const base = first.replace(/\/table$/u, '');
    for (const tab of [
      '/table',
      '/everyone',
      '/everyone/1',
      '/manage',
      '/manage/members',
      '/manage/settings',
    ]) {
      await page.goto(`${base}${tab}`);
    }
  }
  await page.close();
};

/**
 * Before the tests: starts the app (to read the sign-in codes it prints), signs the player in
 * and keeps the session for every test. Returns the teardown that stops the app. In UI mode this
 * runs once, when the window opens, and the app keeps running until you close it.
 */
export default async function globalSetup() {
  // Which data the tests see: the database from this terminal (or .env), and the player.
  const database = process.env.DATABASE_URL ? new URL(process.env.DATABASE_URL) : undefined;
  process.stdout.write(
    `e2e: database ${database ? `${database.pathname.slice(1)} on ${database.hostname}` : 'not set'}, signed in as ${player.email}\n`,
  );
  const app = await startApp({ logFile: appLogPath });
  try {
    const browser = await chromium.launch();
    const context = await browser.newContext({
      baseURL: app.url,
      timezoneId: player.timeZone,
    });
    await signIn(context, app, player);
    await warmUp(context, app.url);
    await mkdir(dirname(storageStatePath), { recursive: true });
    await context.storageState({ path: storageStatePath });
    await browser.close();
  } catch (error) {
    await app.stop();
    throw error;
  }
  return () => app.stop();
}
