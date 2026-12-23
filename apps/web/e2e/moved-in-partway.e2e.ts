import { expect, test } from './fixtures.ts';
import { leagueRow, leagueTab, mainTab } from './screens.ts';

test('a league that moved in partway: starting points, Home or Away picks, people still to join', async ({
  page,
  tap,
  pause,
  scroll,
}) => {
  await page.goto('/leagues');
  await tap(leagueRow(page, 'Sunday Group'));
  await page.waitForURL(/\/table$/u);
  await pause(2000);
  await scroll(400);
  await pause(1500);

  await tap(leagueTab(page, 'Picks'));
  await page.waitForURL(/\/everyone/u);
  await expect(page.getByText('A draw counts as Away.').first()).toBeVisible();
  await pause(2000);

  // The admin's view: two people from before the app haven't joined yet.
  await tap(leagueTab(page, 'Manage'));
  await tap(page.getByRole('link', { name: 'Members', exact: true }));
  await expect(page.getByText('Max').first()).toBeVisible();
  await pause(2500);
  await tap(mainTab(page, 'My picks'));
  await pause(1000);
});
