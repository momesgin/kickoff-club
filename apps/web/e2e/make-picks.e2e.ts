import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { chromium, devices } from 'playwright';

import { startApp } from './app.ts';
import { DEMO, pause, prepareDemo, tap, videoDir } from './demo.ts';
import { signIn } from './session.ts';

import type { App } from './app.ts';
import type { Browser, BrowserContext, Page } from 'playwright';

// The admin of the demo leagues, as in `db:test-data --admin mo@example.com --admin-name Mo`.
const player = { email: 'mo@example.com', name: 'Mo', timeZone: 'America/Vancouver' };
const phone = devices['iPhone 15'];
/** The scores this scene types, top match first. */
const scores = [
  { home: 2, away: 1 },
  { home: 1, away: 1 },
  { home: 0, away: 2 },
  { home: 3, away: 1 },
];

let app: App | undefined;
let browser: Browser | undefined;

before(async () => {
  // The browser first: when it's missing, nothing else has started.
  browser = await chromium.launch();
  app = await startApp();
});

after(async () => {
  try {
    await browser?.close();
  } finally {
    await app?.stop();
  }
});

/** The app and the browser, which `before` has started. */
const started = () => {
  if (!app || !browser) throw new Error('The app or the browser did not start.');
  return { app, browser };
};

const startButtons = (page: Page) => page.getByRole('button', { name: /^Pick a score:/u });
const plusButtons = (page: Page) => page.getByRole('button', { name: /goals, increase$/u });
const savedCount = (page: Page, saved: number, total: number) =>
  page.getByText(
    saved === total ? `All ${String(total)} saved` : `${String(saved)} of ${String(total)} saved`,
  );

/** Signs in and clears this week's picks, so every run starts from an empty week. Not recorded. */
const freshWeek = async (): Promise<BrowserContext> => {
  const { app, browser } = started();
  const context = await browser.newContext({ ...phone, reducedMotion: 'reduce' });
  await signIn(context, app, player);
  const page = await context.newPage();
  await page.goto(`${app.url}/picks`);
  await startButtons(page)
    .or(page.getByRole('button', { name: /^Clear pick:/u }))
    .first()
    .waitFor();
  const clear = page.getByRole('button', { name: /^Clear pick:/u });
  for (let left = await clear.count(); left > 0; left -= 1) {
    await clear.first().click();
    // Wait for that card to empty before the next click.
    await page.waitForFunction(
      (expected) =>
        document.querySelectorAll('button[aria-label^="Clear pick:"]').length === expected,
      left - 1,
    );
  }
  const total = await startButtons(page).count();
  await savedCount(page, 0, total).waitFor({ timeout: 10_000 });
  await page.close();
  return context;
};

void test('make your picks: set scores with plus and minus, watch them save, clear one', async () => {
  const { app, browser } = started();
  const setup = await freshWeek();
  const context = await browser.newContext({
    ...phone,
    storageState: await setup.storageState(),
    ...(DEMO && {
      recordVideo: { dir: videoDir, size: { width: 393 * 2, height: 852 * 2 } },
    }),
  });
  await setup.close();
  await prepareDemo(context);
  const page = await context.newPage();

  await page.goto(`${app.url}/picks`);
  await startButtons(page).first().waitFor();
  const total = await startButtons(page).count();
  assert.ok(total >= scores.length, `expected at least ${String(scores.length)} open matches`);
  await savedCount(page, 0, total).waitFor();
  await pause(page, 1500);

  for (const [index, score] of scores.entries()) {
    // The first empty card is the next match down: the ones above already have a score.
    await tap(startButtons(page).first());
    const home = plusButtons(page).nth(index * 2);
    const away = plusButtons(page).nth(index * 2 + 1);
    for (let goal = 0; goal < score.home; goal += 1) await tap(home);
    for (let goal = 0; goal < score.away; goal += 1) await tap(away);
    await savedCount(page, index + 1, total).waitFor({ timeout: 10_000 });
    await pause(page, 600);
  }

  // Take the last one back.
  await tap(page.getByRole('button', { name: /^Clear pick:/u }).last());
  await savedCount(page, scores.length - 1, total).waitFor({ timeout: 10_000 });
  await pause(page, 2000);

  const video = page.video();
  await context.close();
  if (video) {
    const path = `${videoDir}make-picks.webm`;
    await video.saveAs(path);
    await video.delete();
    process.stdout.write(`Video: ${path}\n`);
  }
});
