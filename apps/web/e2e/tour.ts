import { test } from './fixtures.ts';
import { leagueTab, mainTab } from './screens.ts';
import { openStage, stageSize } from './stage.ts';
import {
  askAssistant,
  chooseReminder,
  makePicks,
  openAssistant,
  openEveryonesPicks,
  openOfficeManage,
  openReminders,
  openTeamImages,
  signIn,
  teamImagesSaved,
  uploadTeamImages,
} from './steps.ts';
import { endLines, needsForVideos, prepare, videoPath } from './video.ts';

import type { Caption, Layout } from './stage.ts';

/** The words for each part of the tour. */
export interface TourCaptions {
  readonly signIn: Caption;
  readonly teamImages: Caption;
  readonly picks: Caption;
  readonly sealed: Caption;
  readonly reminder: Caption;
  readonly everyonesPicks: Caption;
  readonly table: Caption;
  readonly results: Caption;
  readonly assistant: Caption;
  /** When the assistant proposes a change. Without it, the words stay as they are. */
  readonly proposal?: Caption;
}

/**
 * One video: a matchweek from sign-in to the table, then the league assistant. Both videos show
 * the same steps and differ in shape and words.
 */
export const recordTour = (
  title: string,
  { name, layout, captions }: { name: string; layout: Layout; captions: TourCaptions },
) => {
  test.use({ storageState: { cookies: [], origins: [] }, viewport: stageSize(layout) });

  test(title, async ({ page, browser, tap, type, pause, scroll }) => {
    await needsForVideos();
    const sheet = await prepare(browser);
    const stage = await openStage(page, layout, captions.signIn);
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

    await stage.cut(captions.teamImages, () => openTeamImages(offCamera));
    await stage.fast(1.5, () => uploadTeamImages(scene, sheet));

    await stage.cut(captions.picks, async () => {
      await teamImagesSaved(scene);
      await app.goto('/picks');
    });
    await stage.fast(2, () => makePicks(scene));

    await stage.caption(captions.sealed);
    await scene.scroll(-800);
    await pause(3000);

    await stage.cut(captions.reminder, () => openReminders(scene));
    await chooseReminder(scene);

    await stage.cut(captions.everyonesPicks, () => openEveryonesPicks(scene));
    await pause(1500);
    await scene.scroll(600);
    await pause(2000);

    await stage.caption(captions.table);
    await tap(leagueTab(app, 'Table'));
    await app.waitForURL(/\/table$/u);
    await pause(3000);

    await stage.caption(captions.results);
    await tap(mainTab(app, 'Results'));
    await app.waitForURL(/\/results/u);
    await pause(1500);
    // From two days before the deadline, Results opens on the open week, with nothing scored yet.
    if (await app.getByText('Picks are sealed until kickoff.').isVisible()) {
      await tap(app.getByRole('link', { name: /^Previous: /u }));
      await pause(1500);
    }
    await scene.scroll(400);
    await pause(1500);

    // Manage first, so the viewer sees that page and where the assistant lives.
    await stage.cut(captions.assistant, () => openOfficeManage(offCamera));
    await pause(2200);
    await openAssistant(scene);
    await pause(600);
    const { proposal } = captions;
    await askAssistant(scene, proposal && (() => stage.caption(proposal)));

    await stage.endCard(endLines, 3500);
    const seconds = await stage.save(videoPath(name));
    process.stdout.write(`${name}.mp4: ${seconds.toFixed(0)} seconds\n`);
  });
};
