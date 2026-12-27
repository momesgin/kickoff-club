import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { drawBadges, drawLeagueLogo } from './badges.ts';
import { test } from './fixtures.ts';
import { player, storageStatePath } from './player.ts';
import { checkFfmpeg } from './recorder.ts';
import { listTeams, resetPlayer } from './reset.ts';
import { importedPlayer } from './steps.ts';

import type { Browser, BrowserContext } from '@playwright/test';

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

/** Resets the player and Office Picks (its imported player and logo). Returns the picture of every badge. */
export const prepare = async (browser: Browser, { badgesSaved }: { badgesSaved: boolean }) => {
  const { badges, sheet } = await drawBadges(browser, await listTeams());
  await resetPlayer(player.email, {
    teamImages: true,
    importedPlayer: importedPlayer.before,
    leagueLogo: await drawLeagueLogo(browser),
    ...(badgesSaved && { badges }),
  });
  return sheet;
};

/** Signs the player in at once, with the session global setup kept. */
export const signInOffCamera = async (context: BrowserContext) => {
  const saved = JSON.parse(readFileSync(storageStatePath, 'utf8')) as Awaited<
    ReturnType<BrowserContext['storageState']>
  >;
  await context.addCookies(saved.cookies);
};

export const endLines = [
  'Next.js · Postgres · Timelock encryption · MCP · Claude',
  'github.com/momesgin/kickoff-club',
] as const;
