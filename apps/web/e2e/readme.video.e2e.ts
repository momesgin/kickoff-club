import { test } from './fixtures.ts';
import { openStage, stageSize } from './stage.ts';
import {
  askAssistant,
  checkResultsAndTable,
  chooseReminder,
  makePicks,
  openAssistant,
  openReminders,
  openTeamImages,
  seeEveryonesPicks,
  signIn,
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
  const stage = await openStage(page, 'wide', '/');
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

  await stage.caption({
    title: 'Score picks with friends',
    line: 'Sign in with a code by email. No password.',
  });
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
    () => app.goto('/picks'),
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
      line: 'See what everyone picked and the points they got. Big leagues show the most picked scores.',
    },
    () => app.goto('/leagues'),
  );
  await stage.fast(1.6, () => seeEveryonesPicks(scene));

  await stage.caption({
    title: 'Results and tables',
    line: 'They update themselves, matchweek by matchweek.',
  });
  await stage.fast(1.6, () => checkResultsAndTable(scene));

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
