import { expect } from '@playwright/test';

import { player } from './player.ts';
import {
  clearButtons,
  leagueRow,
  leagueTab,
  mainTab,
  plusButtons,
  savedCount,
  startButtons,
} from './screens.ts';
import { appLogMark, signInCodeFromLog } from './sign-in-codes.ts';

import type { Locator, Page } from '@playwright/test';

/**
 * The steps of the scenes, so the e2e tests can run each on its own and the demo tours can chain
 * them into one longer video.
 */
export interface Scene {
  readonly page: Page;
  readonly tap: (
    target: Locator,
    options?: { position?: { x: number; y: number } },
  ) => Promise<void>;
  readonly type: (target: Locator, text: string) => Promise<void>;
  readonly pause: (ms: number) => Promise<void>;
  readonly scroll: (pixels: number) => Promise<void>;
}

/** From the landing page to My picks, with the code the app emails. Starts signed out. */
export const signIn = async ({ page, tap, type, pause }: Scene) => {
  await page.goto('/');
  const continueWithEmail = page.getByRole('link', { name: 'Continue with email' });
  await continueWithEmail.waitFor();
  await pause(2000);

  await tap(continueWithEmail);
  await type(page.getByLabel('Email'), player.email);
  const from = appLogMark();
  await tap(page.getByRole('button', { name: 'Send my code' }));

  await page.waitForURL((at) => at.pathname === '/sign-in/code');
  const code = await signInCodeFromLog(player.email, from);
  await pause(800);
  await type(page.getByLabel('6-digit code'), code);
  await tap(page.getByRole('button', { name: 'Sign in' }));

  await page.waitForURL((at) => at.pathname === '/picks');
  await expect(page.getByText(/ saved$/u)).toBeVisible();
  await pause(2000);
};

/** The scores the picks step types, top match first. */
const scores = [
  { home: 2, away: 1 },
  { home: 1, away: 1 },
  { home: 0, away: 2 },
  { home: 3, away: 1 },
];

/**
 * On My picks with an empty week: four scores with the plus buttons, each saved, then one taken
 * back with Clear.
 */
export const makePicks = async (scene: Scene) => {
  const { page, tap, pause } = scene;
  if (new URL(page.url()).pathname !== '/picks') await page.goto('/picks');
  await startButtons(page).first().waitFor();
  const total = await startButtons(page).count();
  expect(total).toBeGreaterThanOrEqual(scores.length);
  await expect(savedCount(page, 0, total)).toBeVisible();
  await pause(1500);
  await readTheRules(scene);

  for (const [index, score] of scores.entries()) {
    // The first empty card is the next match down: the ones above already have a score.
    await tap(startButtons(page).first());
    const home = plusButtons(page).nth(index * 2);
    const away = plusButtons(page).nth(index * 2 + 1);
    for (let goal = 0; goal < score.home; goal += 1) await tap(home);
    for (let goal = 0; goal < score.away; goal += 1) await tap(away);
    await expect(savedCount(page, index + 1, total)).toBeVisible({ timeout: 10_000 });
    await pause(600);
  }

  await tap(clearButtons(page).last());
  await expect(savedCount(page, scores.length - 1, total)).toBeVisible({ timeout: 10_000 });
  await pause(2000);
};

/**
 * Closes a sheet with a tap above it, on the dimmed page, as a person would. Escape would also
 * close it, but then the browser shows the keyboard focus ring on the button that opened it.
 */
const closeSheet = async ({ page, tap }: Scene, sheet: Locator) => {
  // Near the top of the screen, above the sheet: its dimmed backdrop, which is part of the dialog.
  const box = await sheet.boundingBox();
  const width = page.viewportSize()?.width ?? 400;
  await tap(sheet, { position: { x: width / 2 - (box?.x ?? 0), y: 24 - (box?.y ?? 0) } });
  await expect(sheet).toBeHidden();
};

/** The info button by the My picks title: how picks stay private and how they score. */
export const readTheRules = async (scene: Scene) => {
  const { page, tap, pause } = scene;
  await tap(page.getByRole('button', { name: 'Scoring rules' }));
  const rules = page.getByRole('dialog', { name: 'Scoring rules' });
  await expect(rules).toBeVisible();
  await expect(rules.getByText('Exact score')).toBeVisible();
  await pause(4500);
  await closeSheet(scene, rules);
  await pause(800);
};

/** One pick, saved and sealed until the deadline. */
export const saveOnePick = async ({ page, tap, pause }: Scene) => {
  await page.goto('/picks');
  await startButtons(page).first().waitFor();
  await pause(1500);
  await tap(startButtons(page).first());
  await tap(plusButtons(page).nth(0));
  await tap(plusButtons(page).nth(0));
  await tap(plusButtons(page).nth(1));
  await expect(page.getByText(/Locks in/u)).toBeVisible({ timeout: 10_000 });
  await pause(2000);
};

/**
 * Last week, past its deadline: everyone's picks in a small league under each match, then in EPL
 * the most picked scores and all of them in a sheet.
 */
export const seeEveryonesPicks = async (scene: Scene) => {
  const { page, tap, pause, scroll } = scene;
  await tap(mainTab(page, 'Leagues'));
  await tap(leagueRow(page, 'Office Picks'));
  await page.waitForURL(/\/table$/u);
  await pause(1200);
  await tap(leagueTab(page, 'Picks'));
  await page.waitForURL(/\/everyone/u);
  await expect(page.getByRole('list', { name: /^Picks in /u }).first()).toBeVisible();
  await pause(1500);
  await scroll(600);
  await pause(1500);

  await tap(mainTab(page, 'Leagues'));
  await tap(leagueRow(page, 'Everyone’s EPL'));
  await page.waitForURL(/\/table$/u);
  await tap(leagueTab(page, 'Picks'));
  await page.waitForURL(/\/everyone/u);
  const seeAll = page.getByRole('button', { name: /^See all \d+ picks$/u }).first();
  await seeAll.waitFor();
  await pause(1500);
  await tap(seeAll);
  const sheet = page.getByRole('dialog');
  await expect(sheet).toBeVisible();
  await pause(2500);
  await closeSheet(scene, sheet);
  await pause(1000);
};

/** Results matchweek by matchweek, then a league's table. */
export const checkResultsAndTable = async ({ page, tap, pause, scroll }: Scene) => {
  await tap(mainTab(page, 'Results'));
  await page.waitForURL(/\/results/u);
  await expect(page.getByRole('link', { name: /^Previous: /u })).toBeVisible();
  await pause(1500);
  await scroll(500);
  await pause(1200);
  await scroll(-500);

  await tap(page.getByRole('link', { name: /^Previous: /u }));
  await page.waitForURL(/\/results\/\d+$/u);
  await pause(1500);
  await tap(page.getByRole('link', { name: /^Previous: /u }));
  await page.waitForURL(/\/results\/\d+$/u);
  await pause(1500);

  await tap(mainTab(page, 'Leagues'));
  await tap(leagueRow(page, 'Office Picks'));
  await page.waitForURL(/\/table$/u);
  await expect(leagueTab(page, 'Table')).toBeVisible();
  await pause(2000);
  await scroll(400);
  await pause(2000);
};

/** Search the public leagues, filter to Public, find one by name and join it in one tap. */
export const findAndJoinLeague = async ({ page, tap, type, pause }: Scene) => {
  await tap(mainTab(page, 'Leagues'));
  await page.waitForURL(/\/leagues$/u);
  await pause(1500);

  await tap(page.getByRole('link', { name: 'Search leagues' }));
  await expect(page.getByRole('list', { name: 'Public leagues you can join' })).toBeVisible();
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
};

/** The first step of making a league. It stops there, so no league is made. */
export const startCreatingLeague = async ({ page, tap, pause }: Scene) => {
  await tap(mainTab(page, 'Leagues'));
  await tap(page.getByRole('link', { name: 'Create a league' }).first());
  await expect(page.getByRole('heading', { name: 'What will you predict?' })).toBeVisible();
  await pause(2500);
};

/**
 * EPL's team images, from one image of every club's logo: Claude finds and cuts out each logo,
 * you check the matches and save, and My picks shows them on the cards. The player must be EPL's
 * admin (see `resetPlayer`), and the app needs ANTHROPIC_API_KEY.
 */
export const uploadTeamImages = async ({ page, tap, pause, scroll }: Scene, sheetPath: string) => {
  await tap(mainTab(page, 'Leagues'));
  await tap(leagueRow(page, 'Everyone’s EPL'));
  await page.waitForURL(/\/table$/u);
  await pause(1000);
  await tap(leagueTab(page, 'Manage'));
  await tap(page.getByRole('link', { name: 'Settings', exact: true }));
  await tap(page.locator('summary').filter({ hasText: 'Team images' }));
  const upload = page.getByRole('button', { name: 'Upload one image of all logos' });
  await upload.waitFor();
  await pause(1500);

  const chooser = page.waitForEvent('filechooser');
  await tap(upload);
  await (await chooser).setFiles(sheetPath);
  const check = page.getByRole('heading', { name: 'Check the images' });
  await expect(check).toBeVisible({ timeout: 120_000 });
  await pause(2500);
  await scroll(700);
  await pause(1500);
  await tap(page.getByRole('button', { name: /^Save \d+ images?$/u }));
  await expect(check).toBeHidden({ timeout: 30_000 });
  await pause(2500);

  await tap(mainTab(page, 'My picks'));
  await startButtons(page).first().waitFor();
  await pause(3000);
};
