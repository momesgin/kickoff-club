import { test } from './fixtures.ts';
import { leagueTab, mainTab } from './screens.ts';
import { openStage, stageSize } from './stage.ts';
import {
  askAssistant,
  chooseReminder,
  makePicks,
  openAssistant,
  openEveryonesPicks,
  openReminders,
  openTeamImages,
  signIn,
  teamImagesSaved,
  uploadTeamImages,
} from './steps.ts';
import { endLines, needsForVideos, prepare, videoPath } from './video.ts';

test.use({ storageState: { cookies: [], origins: [] }, viewport: stageSize('wide') });

test('README video: a matchweek from sign-in to the table', async ({
  page,
  browser,
  tap,
  type,
  pause,
  scroll,
}) => {
  await needsForVideos();
  const sheet = await prepare(browser, { badgesSaved: false });
  const stage = await openStage(page, 'wide', {
    path: '/',
    caption: {
      title: 'Score picks with friends',
      line: 'Sign in with a code by email. No password.',
    },
  });
  const { app } = stage;
  const scene = {
    page: app,
    tap,
    type,
    pause,
    scroll: (pixels: number) => scroll(pixels, stage.phone),
    fastForward: (work: () => Promise<void>) => stage.fast(6, work),
  };
  /** The same scene off camera: straight to it, with no pointer or pauses. */
  const offCamera = { ...scene, tap: (target: Parameters<typeof tap>[0]) => target.click() };

  await pause(1200);
  await stage.fast(2, () => signIn(scene));

  await stage.cut(
    {
      title: 'One picture, every badge',
      line: 'Claude finds each badge, cuts it out and matches it to its club. The admin checks before saving.',
    },
    () => openTeamImages(offCamera),
  );
  await stage.fast(1.5, () => uploadTeamImages(scene, sheet));

  await stage.cut(
    {
      title: 'Guess every score',
      line: '3 points for the exact score, 1 for the right result. Each pick saves as you make it.',
    },
    async () => {
      await teamImagesSaved(scene);
      await app.goto('/picks');
    },
  );
  await stage.fast(2, () => makePicks(scene));

  await stage.caption({
    title: 'Sealed until the deadline',
    line: 'Your browser encrypts each pick. The admin can’t read it, and neither can Kickoff Club.',
  });
  await scene.scroll(-800);
  await pause(3000);

  await stage.cut(
    {
      title: 'Forgot to pick?',
      line: 'An email reminds you before the deadline, at the time you choose.',
    },
    () => openReminders(scene),
  );
  await chooseReminder(scene);

  await stage.cut(
    {
      title: 'At the deadline, every pick opens',
      line: 'See what everyone in the league picked, and the points they got.',
    },
    () => openEveryonesPicks(scene),
  );
  await pause(1500);
  await scene.scroll(600);
  await pause(2000);

  await stage.caption({ title: 'The table updates itself', line: 'No more spreadsheets.' });
  await tap(leagueTab(app, 'Table'));
  await app.waitForURL(/\/table$/u);
  await pause(3000);

  await stage.caption({
    title: 'Every matchweek, scored',
    line: 'Your own picks next to the real results.',
  });
  await tap(mainTab(app, 'Results'));
  await app.waitForURL(/\/results/u);
  await pause(1500);
  await scene.scroll(400);
  await pause(1500);

  await stage.cut(
    {
      title: 'An AI agent for the admin',
      line: 'It answers from the league’s own data, and proposes changes. Nothing is saved until you approve.',
    },
    () => openAssistant(offCamera),
  );
  await askAssistant(scene);

  await stage.endCard(endLines, 3500);
  const seconds = await stage.save(videoPath('readme'));
  process.stdout.write(`readme.mp4: ${seconds.toFixed(0)} seconds\n`);
});
