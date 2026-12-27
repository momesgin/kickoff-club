import { expect, test } from './fixtures.ts';
import { leagueRow, leagueTab, plusButtons, savedCount, startButtons } from './screens.ts';
import { openStage, stageSize } from './stage.ts';
import { askAssistant, chooseReminder, openAssistant, openReminders } from './steps.ts';
import { needsForVideos, prepare, endLines, signInOffCamera, videoPath } from './video.ts';

test.use({ storageState: { cookies: [], origins: [] }, viewport: stageSize('tall') });

test('LinkedIn video: nobody can see your picks', async ({
  page,
  context,
  browser,
  tap,
  type,
  pause,
  scroll,
}) => {
  await needsForVideos();
  await prepare(browser, { badgesSaved: true });
  const stage = await openStage(page, 'tall', '/');
  const { app } = stage;
  const scene = {
    page: app,
    tap,
    type,
    pause,
    scroll: (pixels: number) => scroll(pixels, stage.phone),
    fastForward: (work: () => Promise<void>) => stage.fast(6, work),
  };

  await stage.caption({
    title: 'Nobody can see my picks early',
    line: 'I built a football picks app for friends, and for anyone who wants to join',
  });
  await pause(2200);
  await tap(app.getByRole('link', { name: 'Continue with email' }));

  await stage.cut(
    { title: 'Guess every score', line: 'Each pick saves as you make it' },
    async () => {
      await signInOffCamera(context);
      await app.goto('/picks');
      await startButtons(app).first().waitFor();
    },
  );
  const total = await startButtons(app).count();
  await pause(500);
  await stage.fast(1.5, async () => {
    for (const [index, score] of [
      { home: 2, away: 1 },
      { home: 1, away: 1 },
      { home: 0, away: 2 },
    ].entries()) {
      await tap(startButtons(app).first());
      for (let goal = 0; goal < score.home; goal += 1) await tap(plusButtons(app).nth(index * 2));
      for (let goal = 0; goal < score.away; goal += 1) {
        await tap(plusButtons(app).nth(index * 2 + 1));
      }
      await expect(savedCount(app, index + 1, total)).toBeVisible({ timeout: 10_000 });
    }
  });

  await stage.caption({
    title: 'Not the admin.\nNot even Kickoff Club.',
    line: 'Your browser encrypts each pick until the deadline',
  });
  await scene.scroll(-600);
  await pause(2600);

  await stage.cut(
    { title: 'Forgot to pick?', line: 'You get an email before the deadline, when you choose' },
    () => openReminders(scene),
  );
  await chooseReminder(scene);

  await stage.cut(
    { title: 'At the deadline, they all open', line: 'Everyone’s picks, and the points they got' },
    async () => {
      await app.goto('/leagues');
      await leagueRow(app, 'Office Picks').click();
      await app.waitForURL(/\/table$/u);
      await leagueTab(app, 'Picks').click();
      await app.waitForURL(/\/everyone/u);
      await expect(app.getByRole('list', { name: /^Picks in /u }).first()).toBeVisible();
    },
  );
  await pause(1500);
  await scene.scroll(600);
  await pause(1500);

  await stage.caption({ title: 'The table updates itself', line: 'No more spreadsheets' });
  await tap(leagueTab(app, 'Table'));
  await app.waitForURL(/\/table$/u);
  await pause(2500);

  await stage.cut(
    { title: 'The admin gets an AI agent', line: 'It answers from the league’s own data' },
    () => openAssistant({ ...scene, tap: (target) => target.click() }),
  );
  await pause(600);
  await askAssistant(scene, () =>
    stage.caption({ title: 'It proposes. You approve.', line: 'Nothing changes until you say so' }),
  );

  await stage.endCard(endLines, 3500);
  const seconds = await stage.save(videoPath('linkedin'));
  process.stdout.write(`linkedin.mp4: ${seconds.toFixed(0)} seconds\n`);
});
