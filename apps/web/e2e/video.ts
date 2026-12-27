import { fileURLToPath } from 'node:url';

import { drawBadges, drawLeagueLogo } from './badges.ts';
import { test } from './fixtures.ts';
import { player } from './player.ts';
import { checkFfmpeg } from './recorder.ts';
import { listTeams, resetPlayer } from './reset.ts';
import { importedPlayer } from './steps.ts';

import type { Browser } from '@playwright/test';

/** Where a finished video goes. Git-ignored. */
export const videoPath = (name: string) =>
  fileURLToPath(new URL(`videos/${name}.mp4`, import.meta.url));

/** The videos show Claude's real answers, so they need a key and ffmpeg. */
export const needsForVideos = async () => {
  test.skip(
    !process.env.ANTHROPIC_API_KEY,
    'The videos show Claude at work: set ANTHROPIC_API_KEY in .env. A run costs a few cents.',
  );
  await checkFfmpeg();
};

/**
 * Resets the player and Office Picks (its imported player, logo and table). Returns the picture of
 * every badge.
 */
export const prepare = async (browser: Browser) => {
  const sheet = await drawBadges(browser, await listTeams());
  await resetPlayer(player.email, {
    teamImages: true,
    importedPlayer: importedPlayer.before,
    tableMoves: true,
    leagueLogo: await drawLeagueLogo(browser),
  });
  return sheet;
};

export const endLines = [
  'Next.js · Postgres · Timelock encryption · MCP · Claude',
  'github.com/momesgin/kickoff-club',
] as const;
