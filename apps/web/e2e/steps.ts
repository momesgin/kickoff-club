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

/** What the steps need from Playwright's page. A frame has it all too. */
export type AppPage = Pick<
  Page,
  'getByLabel' | 'getByRole' | 'getByText' | 'goto' | 'locator' | 'url' | 'waitForURL'
>;

/**
 * The steps of the scenes, so the e2e tests can run each on its own and the videos can chain them.
 */
export interface Scene {
  /** The app: a page, or the frame it runs in inside a video. */
  readonly page: AppPage;
  readonly tap: (
    target: Locator,
    options?: { position?: { x: number; y: number } },
  ) => Promise<void>;
  readonly type: (target: Locator, text: string) => Promise<void>;
  readonly pause: (ms: number) => Promise<void>;
  readonly scroll: (pixels: number) => Promise<void>;
  /** Plays a wait faster than it was, in the videos. The e2e tests just wait. */
  readonly fastForward?: (work: () => Promise<void>) => Promise<void>;
}

/** From the landing page to My picks, with the code the app emails. Starts signed out. */
export const signIn = async ({ page, tap, type, pause }: Scene) => {
  // Loading it again would play its opening animation twice in the videos.
  if (new URL(page.url()).pathname !== '/') await page.goto('/');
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
const closeSheet = async ({ tap }: Scene, sheet: Locator) => {
  // Near the top of the screen, above the sheet: its dimmed backdrop, which is part of the dialog.
  const position = await sheet.evaluate(async (element) => {
    // Once it has slid in: the place to tap is measured from the sheet.
    await Promise.allSettled(element.getAnimations().map((animation) => animation.finished));
    const box = element.getBoundingClientRect();
    return { x: window.innerWidth / 2 - box.x, y: 24 - box.y };
  });
  await tap(sheet, { position });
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
  await expect(page.getByText(/^1 of \d+ saved$/u)).toBeVisible({ timeout: 10_000 });
  await pause(2000);
};

/** Goes to the list of leagues, with no tap if it's already on screen. */
const openLeagues = async ({ page, tap }: Pick<Scene, 'page' | 'tap'>) => {
  if (new URL(page.url()).pathname === '/leagues') return;
  await tap(mainTab(page, 'Leagues'));
  await page.waitForURL(/\/leagues$/u);
};

/**
 * On a league's Picks tab: goes to last week, past its deadline, if the tab opened on the open week.
 * It does that from two days before the deadline, or once every match is picked.
 */
const showLastWeek = async (page: AppPage, tap: Scene['tap']) => {
  const picks = page.getByRole('list', { name: /^Picks in /u }).first();
  const sealed = page.getByText('Picks are sealed until kickoff.');
  await expect(picks.or(sealed)).toBeVisible();
  if (await sealed.isVisible()) await tap(page.getByRole('link', { name: /^Previous: /u }));
  await expect(picks).toBeVisible();
};

/**
 * Last week, past its deadline: everyone's picks in a small league under each match, then in EPL
 * the most picked scores and all of them in a sheet.
 */
export const seeEveryonesPicks = async (scene: Scene) => {
  const { page, tap, pause, scroll } = scene;
  await openLeagues({ page, tap });
  await tap(leagueRow(page, 'Office Picks'));
  await page.waitForURL(/\/table$/u);
  await pause(1200);
  await tap(leagueTab(page, 'Picks'));
  await page.waitForURL(/\/everyone/u);
  await showLastWeek(page, tap);
  await pause(1500);
  await scroll(600);
  await pause(1500);

  await openLeagues({ page, tap });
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

/** Opens everyone's picks for last week, past its deadline, in Office Picks. */
export const openEveryonesPicks = async ({ page }: Scene) => {
  await page.goto('/leagues');
  await leagueRow(page, 'Office Picks').click();
  await page.waitForURL(/\/table$/u);
  await leagueTab(page, 'Picks').click();
  await page.waitForURL(/\/everyone/u);
  await showLastWeek(page, (link) => link.click());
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

  await openLeagues({ page, tap });
  await tap(leagueRow(page, 'Office Picks'));
  await page.waitForURL(/\/table$/u);
  await expect(leagueTab(page, 'Table')).toBeVisible();
  await pause(2000);
  await scroll(400);
  await pause(2000);
};

/** Search the public leagues, filter to Public, find one by name and join it in one tap. */
export const findAndJoinLeague = async ({ page, tap, type, pause }: Scene) => {
  await openLeagues({ page, tap });
  await pause(1500);

  await expect(page.getByRole('button', { name: 'Join Vancouver Footy Fans' })).toBeVisible();
  await tap(page.getByRole('link', { name: 'Find a league' }));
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
  await openLeagues({ page, tap });
  await tap(page.getByRole('link', { name: 'Create a league' }).first());
  await expect(page.getByRole('heading', { name: 'What will you predict?' })).toBeVisible();
  await pause(2500);
};

/** Opens the player's reminder settings, with the reminder at 2 hours. */
export const openReminders = async ({ page }: Scene) => {
  await page.goto('/profile');
  const choices = page.getByRole('group', { name: /^Deadline reminder/u });
  await choices.getByText('2 hours').click();
  await choices.scrollIntoViewIfNeeded();
};

/** Picks a time of one's own for the deadline reminder. Starts from `openReminders`. */
export const chooseReminder = async ({ page, tap, pause }: Scene) => {
  await pause(800);
  await tap(
    page.getByRole('group', { name: /^Deadline reminder/u }).getByText('Custom', { exact: true }),
  );
  await expect(page.getByLabel('Reminder time')).toBeVisible();
  await pause(1800);
};

/** Opens Manage in one of the player's leagues. */
const openManage = async ({ page, tap }: Scene, league: string) => {
  await openLeagues({ page, tap });
  await tap(leagueRow(page, league));
  await page.waitForURL(/\/table$/u);
  await tap(leagueTab(page, 'Manage'));
  await page.waitForURL(/\/manage/u);
};

/** Opens EPL's team images, up to the upload buttons. The player must be EPL's admin. */
export const openTeamImages = async (scene: Scene) => {
  const { page, tap } = scene;
  await openManage(scene, 'Everyone’s EPL');
  await tap(page.getByRole('link', { name: 'Settings', exact: true }));
  await tap(page.locator('summary').filter({ hasText: 'Team images' }));
  await page.getByRole('button', { name: 'Upload one image of all logos' }).waitFor();
};

/**
 * EPL's team images, from one picture of every club's badge: Claude finds and cuts out each one,
 * you check the matches and save. It ends while they save, before the page changes under the
 * viewer: `teamImagesSaved` waits for the rest off camera. Starts from `openTeamImages`, and needs
 * ANTHROPIC_API_KEY.
 */
export const uploadTeamImages = async (scene: Scene, sheet: Buffer) => {
  const { page, tap, pause } = scene;
  const fastForward = scene.fastForward ?? ((work: () => Promise<void>) => work());
  const upload = page.getByRole('button', { name: 'Upload one image of all logos' });
  const chooser = upload.page().waitForEvent('filechooser');
  await tap(upload);
  await (await chooser).setFiles({ name: 'badges.png', mimeType: 'image/png', buffer: sheet });
  const check = page.getByRole('heading', { name: 'Check the images' });
  await fastForward(() => check.waitFor({ timeout: 120_000 }));
  await pause(1000);
  const save = page.getByRole('button', { name: /^Save \d+ images?$/u });
  await save.evaluate((element) => {
    element.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  await pause(1300);
  // On this computer they save at once. A real one takes a moment, enough to see it happen.
  await save.page().route('**/manage/settings', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 3000));
    await route.fallback();
  });
  await tap(save);
  await pause(1200);
};

/** Waits until the images from `uploadTeamImages` are saved. */
export const teamImagesSaved = async ({ page }: Scene) => {
  await expect(page.getByRole('heading', { name: 'Check the images' })).toBeHidden({
    timeout: 30_000,
  });
};

/** The name of the imported player before and after the assistant's rename. */
export const importedPlayer = { before: 'Dan (old sheet)', after: 'Dan' } as const;

/** Opens Office Picks' Manage page, with the assistant's floating button. */
export const openOfficeManage = async (scene: Scene) => {
  await openManage(scene, 'Office Picks');
  await scene.page.getByRole('button', { name: 'League assistant' }).waitFor();
};

/** Opens the assistant with its floating button. Starts from `openOfficeManage`. */
export const openAssistant = async ({ page, tap }: Scene) => {
  await tap(page.getByRole('button', { name: 'League assistant' }));
  await expect(page.getByRole('dialog', { name: 'League assistant' })).toBeVisible();
};

/**
 * Asks the assistant who leads, then for a change: it proposes one, and nothing is saved until
 * Approve. Starts from `openAssistant`, and needs ANTHROPIC_API_KEY and `importedPlayer` in the
 * league. Real answers differ a little each time, so it waits for the parts that don't.
 */
export const askAssistant = async (scene: Scene, onProposal?: () => Promise<void>) => {
  const { page, tap, type, pause } = scene;
  const fastForward = scene.fastForward ?? ((work: () => Promise<void>) => work());
  const sheet = page.getByRole('dialog', { name: 'League assistant' });
  const ask = sheet.getByRole('textbox', { name: 'Ask the assistant' });
  const send = sheet.getByRole('button', { name: 'Send' });

  await tap(sheet.getByRole('button', { name: 'Who’s top of the table?' }));
  await fastForward(async () => {
    await expect(sheet.getByText('Read the table')).toBeVisible({ timeout: 60_000 });
    // Send works again once the answer is complete, so a typed ask shows when that is.
    await ask.fill('.');
    await expect(send).toBeEnabled({ timeout: 60_000 });
    await ask.fill('');
  });
  await pause(2500);

  await type(ask, `Rename ${importedPlayer.before} to ${importedPlayer.after}`);
  await tap(send);
  const approve = sheet.getByRole('button', { name: 'Approve' });
  await fastForward(() => approve.waitFor({ timeout: 60_000 }));
  await onProposal?.();
  await pause(1500);
  await tap(approve);
  await expect(sheet.getByRole('button', { name: 'Undo' })).toBeVisible({ timeout: 15_000 });
  await pause(1800);
};
