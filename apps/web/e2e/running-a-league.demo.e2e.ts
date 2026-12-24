import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { test } from './fixtures.ts';
import { player } from './player.ts';
import { resetPlayer } from './reset.ts';
import { startCreatingLeague, uploadTeamImages } from './steps.ts';

/**
 * The image of every club's logo. It isn't in the repo (the logos are the clubs' trademarks):
 * save your own copy here, git-ignored.
 */
const sheetPath = fileURLToPath(new URL('demo-assets/team-logos.png', import.meta.url));

test.beforeEach(async () => {
  await resetPlayer(player.email, { teamImages: true });
});

test('running a league: team images from one picture of every logo, then a new league', async ({
  page,
  tap,
  type,
  pause,
  scroll,
}) => {
  test.skip(!existsSync(sheetPath), `Save the logos image as ${sheetPath} to record this demo.`);
  test.skip(
    !process.env.ANTHROPIC_API_KEY,
    'Finding the logos needs ANTHROPIC_API_KEY in .env, and costs a few cents a run.',
  );
  test.setTimeout(600_000);
  const scene = { page, tap, type, pause, scroll };
  await page.goto('/picks');
  await uploadTeamImages(scene, sheetPath);
  await startCreatingLeague(scene);
});
