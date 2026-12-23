import { expect, test } from './fixtures.ts';
import { leagueRow, leagueTab, mainTab } from './screens.ts';

test('results and the table: points for each match, matchweek by matchweek, and the table', async ({
  page,
  tap,
  pause,
  scroll,
}) => {
  await page.goto('/results');
  await expect(page.getByRole('link', { name: /^Previous: /u })).toBeVisible();
  await pause(1500);
  await scroll(500);
  await pause(1200);
  await scroll(-500);

  await tap(page.getByRole('link', { name: /^Previous: /u }));
  await page.waitForURL(/\/results\/\d+$/u);
  await pause(1500);
  await tap(page.getByRole('link', { name: /^Previous: /u }));
  await page.waitForURL(/\/results\/\d+$/u);
  await pause(1500);

  await tap(mainTab(page, 'Leagues'));
  await tap(leagueRow(page, 'Office Picks'));
  await page.waitForURL(/\/table$/u);
  await expect(leagueTab(page, 'Table')).toBeVisible();
  await pause(2000);
  await scroll(400);
  await pause(2000);
});
