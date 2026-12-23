import { test } from './fixtures.ts';
import { player } from './player.ts';
import { resetPlayer } from './reset.ts';
import { saveOnePick, seeEveryonesPicks } from './steps.ts';

test.beforeEach(async () => {
  await resetPlayer(player.email);
});

test('sealed, then revealed: a pick saves sealed, and after the deadline everyone’s picks show', async ({
  page,
  tap,
  type,
  pause,
  scroll,
}) => {
  const scene = { page, tap, type, pause, scroll };
  await saveOnePick(scene);
  await seeEveryonesPicks(scene);
});
