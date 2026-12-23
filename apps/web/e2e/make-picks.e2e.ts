import { expect, test } from './fixtures.ts';

import type { Page } from '@playwright/test';

/** The scores this scene picks, top match first. */
const scores = [
  { home: 2, away: 1 },
  { home: 1, away: 1 },
  { home: 0, away: 2 },
  { home: 3, away: 1 },
];

const startButtons = (page: Page) => page.getByRole('button', { name: /^Pick a score:/u });
const plusButtons = (page: Page) => page.getByRole('button', { name: /goals, increase$/u });
const clearButtons = (page: Page) => page.getByRole('button', { name: /^Clear pick:/u });
const savedCount = (page: Page, saved: number, total: number) =>
  page.getByText(
    saved === total ? `All ${String(total)} saved` : `${String(saved)} of ${String(total)} saved`,
  );

// Clears this week's picks first, in a context of its own that isn't recorded, so every run
// starts from an empty week.
test.beforeEach(async ({ browser, baseURL, storageState }) => {
  const context = await browser.newContext({ baseURL, storageState, reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto('/picks');
  await startButtons(page).or(clearButtons(page)).first().waitFor();
  for (let left = await clearButtons(page).count(); left > 0; left -= 1) {
    await clearButtons(page).first().click();
    await expect(clearButtons(page)).toHaveCount(left - 1);
  }
  await expect(savedCount(page, 0, await startButtons(page).count())).toBeVisible();
  await context.close();
});

test('make your picks: set scores with plus and minus, watch them save, clear one', async ({
  page,
  tap,
  pause,
}) => {
  await page.goto('/picks');
  await startButtons(page).first().waitFor();
  const total = await startButtons(page).count();
  expect(total).toBeGreaterThanOrEqual(scores.length);
  await expect(savedCount(page, 0, total)).toBeVisible();
  await pause(1500);

  for (const [index, score] of scores.entries()) {
    // The first empty card is the next match down: the ones above already have a score.
    await tap(startButtons(page).first());
    const home = plusButtons(page).nth(index * 2);
    const away = plusButtons(page).nth(index * 2 + 1);
    for (let goal = 0; goal < score.home; goal += 1) await tap(home);
    for (let goal = 0; goal < score.away; goal += 1) await tap(away);
    await expect(savedCount(page, index + 1, total)).toBeVisible({ timeout: 10_000 });
    await pause(600);
  }

  // Take the last one back.
  await tap(clearButtons(page).last());
  await expect(savedCount(page, scores.length - 1, total)).toBeVisible({ timeout: 10_000 });
  await pause(2000);
});
