import { expect, test } from './fixtures.ts';
import { player } from './player.ts';
import { resetPlayer } from './reset.ts';
import { mainTab } from './screens.ts';

test.beforeEach(async () => {
  await resetPlayer(player.email);
});

test('find a league: search public leagues, filter, join one in one tap, or make your own', async ({
  page,
  tap,
  type,
  pause,
}) => {
  await page.goto('/leagues');
  await pause(1500);

  await tap(page.getByRole('link', { name: 'Search leagues' }));
  const results = page.getByRole('list', { name: 'Public leagues you can join' });
  await expect(results).toBeVisible();
  await pause(1500);

  await tap(page.locator('label').filter({ hasText: /^Public$/u }));
  await page.waitForURL(/show=public/u);
  await pause(1200);

  await type(page.getByRole('searchbox', { name: 'Search leagues' }), 'footy');
  const join = page.getByRole('button', { name: 'Join Vancouver Footy Fans' });
  await join.waitFor();
  await pause(1200);
  await tap(join);
  await page.waitForURL(/\/table$/u);
  await expect(page.getByText('Vancouver Footy Fans').first()).toBeVisible();
  await pause(2500);

  // Or make your own. The scene stops on the first step, so no league is made.
  await tap(mainTab(page, 'Leagues'));
  await tap(page.getByRole('link', { name: 'Create a league' }).first());
  await expect(page.getByRole('heading', { name: 'What will you predict?' })).toBeVisible();
  await pause(2500);
});
