import { expect, test } from './fixtures.ts';
import { player } from './player.ts';
import { resetPlayer } from './reset.ts';
import { leagueRow, leagueTab, mainTab, plusButtons, startButtons } from './screens.ts';

test.beforeEach(async () => {
  await resetPlayer(player.email);
});

test('sealed, then revealed: a pick saves sealed, and after the deadline everyone’s picks show', async ({
  page,
  tap,
  pause,
  scroll,
}) => {
  // This week: a pick saves, sealed until the deadline.
  await page.goto('/picks');
  await startButtons(page).first().waitFor();
  await pause(1500);
  await tap(startButtons(page).first());
  await tap(plusButtons(page).nth(0));
  await tap(plusButtons(page).nth(0));
  await tap(plusButtons(page).nth(1));
  await expect(page.getByText(/Locks in/u)).toBeVisible({ timeout: 10_000 });
  await pause(2000);

  // Last week, past its deadline: everyone's picks in a small league, under each match.
  await tap(mainTab(page, 'Leagues'));
  await tap(leagueRow(page, 'Office Picks'));
  await page.waitForURL(/\/table$/u);
  await pause(1200);
  await tap(leagueTab(page, 'Picks'));
  await page.waitForURL(/\/everyone/u);
  await expect(page.getByRole('list', { name: /^Picks in / }).first()).toBeVisible();
  await pause(1500);
  await scroll(600);
  await pause(1500);

  // And in EPL, where everyone plays: the most picked scores, then all of them.
  await tap(mainTab(page, 'Leagues'));
  await tap(leagueRow(page, 'Everyone’s EPL'));
  await page.waitForURL(/\/table$/u);
  await tap(leagueTab(page, 'Picks'));
  await page.waitForURL(/\/everyone/u);
  const seeAll = page.getByRole('button', { name: /^See all \d+ picks$/u }).first();
  await seeAll.waitFor();
  await pause(1500);
  await tap(seeAll);
  await pause(2500);
  await page.keyboard.press('Escape');
  await pause(1000);
});
