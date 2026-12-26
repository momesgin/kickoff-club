import { test } from './fixtures.ts';
import { player } from './player.ts';
import { resetPlayer } from './reset.ts';
import { findAndJoinLeague, startCreatingLeague } from './steps.ts';

test.beforeEach(async () => {
  await resetPlayer(player.email);
});

test('find a league: search public leagues, filter, join one in one tap, or make your own', async ({
  page,
  tap,
  type,
  pause,
  scroll,
}) => {
  const scene = { page, tap, type, pause, scroll };
  await page.goto('/leagues');
  await findAndJoinLeague(scene);
  await startCreatingLeague(scene);
});
