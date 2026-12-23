import { test } from './fixtures.ts';
import { player } from './player.ts';
import { resetPlayer } from './reset.ts';
import {
  checkResultsAndTable,
  findAndJoinLeague,
  makePicks,
  seeEveryonesPicks,
  signIn,
} from './steps.ts';

// A demo: several scenes in one video. Only the demo project runs it; the e2e project runs each
// scene on its own.
test.use({ storageState: { cookies: [], origins: [] } });

test.beforeEach(async () => {
  await resetPlayer(player.email);
});

test('a player’s week: sign in, make picks, see everyone’s picks, results, join a league', async ({
  page,
  tap,
  type,
  pause,
  scroll,
}) => {
  const scene = { page, tap, type, pause, scroll };
  test.setTimeout(600_000);
  await signIn(scene);
  await makePicks(scene);
  await seeEveryonesPicks(scene);
  await checkResultsAndTable(scene);
  await findAndJoinLeague(scene);
});
