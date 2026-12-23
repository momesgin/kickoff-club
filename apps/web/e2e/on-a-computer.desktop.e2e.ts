import { expect, test } from './fixtures.ts';
import { leagueRow, leagueTab, mainTab, startButtons } from './screens.ts';

test('on a computer: My picks with a side panel, a grid of leagues, Manage with a side menu', async ({
  page,
  tap,
  pause,
  scroll,
}) => {
  await page.goto('/picks');
  await startButtons(page).first().waitFor();
  await pause(2000);
  await scroll(500);
  await pause(1500);

  await tap(mainTab(page, 'Leagues'));
  await expect(leagueRow(page, 'Office Picks')).toBeVisible();
  await pause(2000);

  await tap(leagueRow(page, 'Office Picks'));
  await page.waitForURL(/\/table$/u);
  await pause(2000);
  await tap(leagueTab(page, 'Manage'));
  await pause(2500);
});
