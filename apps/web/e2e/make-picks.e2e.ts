import { test } from './fixtures.ts';
import { player } from './player.ts';
import { resetPlayer } from './reset.ts';
import { makePicks } from './steps.ts';

test.beforeEach(async () => {
  await resetPlayer(player.email);
});

test('make your picks: read the scoring rules, set scores with plus and minus, watch them save, clear one', async ({
  page,
  tap,
  type,
  pause,
  scroll,
}) => {
  const scene = { page, tap, type, pause, scroll };
  await makePicks(scene);
});
