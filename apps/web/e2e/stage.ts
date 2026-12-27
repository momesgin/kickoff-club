import { startRecording } from './recorder.ts';

import type { Frame, Locator, Page } from '@playwright/test';

/**
 * People watch these small: LinkedIn on a phone, the README in a column of a page. So each video is
 * as tall as its place allows, and `phone`, the app's own size, is a whole phone screen scaled up
 * to fill the height.
 */
const LAYOUTS = {
  /** Tall, for a phone feed: the words above the phone, one line each. */
  tall: {
    size: { width: 1080, height: 1920 },
    phone: { width: 390, height: 760 },
    scale: 2.18,
    title: 64,
    line: 38,
  },
  /** For a README: the words beside the phone. */
  wide: {
    size: { width: 1600, height: 1200 },
    phone: { width: 390, height: 760 },
    scale: 1.5,
    title: 84,
    line: 42,
  },
} as const;

export type Layout = keyof typeof LAYOUTS;

export const stageSize = (layout: Layout) => LAYOUTS[layout].size;

export interface Caption {
  /** A line break in it shows as one. */
  readonly title: string;
  readonly line: string;
}

export interface Stage {
  /** The app, in the phone. */
  readonly app: Frame;
  readonly phone: Locator;
  /** Changes the words. */
  caption(caption: Caption): Promise<void>;
  /** Fades the phone out, does the work off camera, and fades back in, with new words. */
  cut(caption: Caption, work: () => Promise<unknown>): Promise<void>;
  /** Plays what happens in `work` this many times as fast. */
  fast(times: number, work: () => Promise<unknown>): Promise<void>;
  /** Swaps everything for the logo and these lines, and holds it. */
  endCard(lines: readonly string[], ms: number): Promise<void>;
  /** Writes the video. Returns its length in seconds. */
  save(path: string): Promise<number>;
}

/** The mark from packages/ui's Logo, in its brand colours. */
const logo = `<svg viewBox="0 0 32 32" aria-hidden="true">
  <g fill="var(--color-gray-0)">
    <path d="M5.44 5.12H10.56V26.88H5.44Z"/>
    <path d="M17.104 16.32L25.552 26.88H18.992L13.104 19.52Z"/>
  </g>
  <path fill="var(--color-accent-brand)"
    d="M5.44 9.5L11.725 15.782L18.579 5.12H24.666L12.595 23.898L5.44 16.739Z"/>
</svg>`;

const FADE = 300;

/** The stage's page. `head` is the app's own style sheets, for its colours, fonts and pattern. */
const stageHtml = (layout: Layout, htmlClass: string, head: string) => {
  const { size, phone, scale, title, line } = LAYOUTS[layout];
  const width = phone.width * scale;
  const height = phone.height * scale;
  const edge = 10;
  return `<!doctype html>
<html lang="en" data-theme="dark" class="${htmlClass}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=${String(size.width)}">
${head}
<style>
  body { overflow: hidden; width: ${String(size.width)}px; height: ${String(size.height)}px; padding: 0; }
  .show { position: absolute; inset: 0; display: flex; align-items: center; transition: opacity ${String(FADE)}ms; }
  .tall { flex-direction: column; justify-content: space-between; padding: 20px 30px 24px; text-align: center; }
  .wide { justify-content: center; gap: 90px; }
  .words { transition: opacity ${String(FADE)}ms; }
  .wide .words { width: 740px; }
  .tall .words { flex: 1; display: flex; flex-direction: column; justify-content: center; }
  .words h1 { margin: 0; font: 700 ${String(title)}px/1.1 var(--font-family-display); text-wrap: balance; white-space: pre-line; }
  .words p { margin: ${String(line / 2)}px 0 0; font: 400 ${String(line)}px/1.35 var(--font-family-body); color: var(--color-text-secondary); text-wrap: balance; }
  .phone { flex: none; width: ${String(width + 2 * edge)}px; height: ${String(height + 2 * edge)}px; padding: ${String(edge)}px;
    border-radius: 58px; background: var(--color-gray-700); }
  .screen { width: 100%; height: 100%; clip-path: inset(0 round 48px); background: var(--color-bg-page); }
  iframe { display: block; width: ${String(phone.width)}px; height: ${String(phone.height)}px; border: 0;
    transform: scale(${String(scale)}); transform-origin: 0 0; transition: opacity ${String(FADE)}ms; }
  .end { flex-direction: column; justify-content: center; opacity: 0; text-align: center; pointer-events: none; }
  .end svg { width: 220px; height: 220px; }
  .end h1 { margin: 24px 0 20px; font: 700 96px/1.1 var(--font-family-display); }
  .end p { margin: 14px 0 0; font: 400 38px/1.4 var(--font-family-body); color: var(--color-text-secondary); }
  .hidden { opacity: 0 !important; }
</style>
</head>
<body>
  <div class="show ${layout}" id="show">
    <div class="words" id="words"><h1></h1><p></p></div>
    <div class="phone" id="phone"><div class="screen"><iframe name="app" title="Kickoff Club"></iframe></div></div>
  </div>
  <div class="show end" id="end">${logo}<h1>Kickoff Club</h1><div id="lines"></div></div>
</body>
</html>`;
};

/**
 * A page with the app in a phone frame and words around it, recorded as one video. The app runs in
 * an iframe at a phone's size, scaled up by the browser, so its text is as sharp as the video. It
 * starts on the landing page, loaded and with the first words in place, because players show the
 * first frame before anyone presses play.
 */
export const openStage = async (page: Page, layout: Layout, first: Caption): Promise<Stage> => {
  // The app refuses to be framed, which is right for the real site. Only here, in this browser,
  // its pages lose the headers that say so.
  await page.route('**/*', async (route) => {
    if (route.request().resourceType() !== 'document') {
      await route.fallback();
      return;
    }
    const response = await route.fetch({ maxRedirects: 0 });
    const headers = response.headers();
    delete headers['x-frame-options'];
    delete headers['content-security-policy'];
    await route.fulfill({ response, headers });
  });

  const landing = await (await page.request.get('/')).text();
  const htmlClass = /<html[^>]* class="([^"]*)"/u.exec(landing)?.[1] ?? '';
  const sheets = landing.match(/<link rel="stylesheet"[^>]*>/gu) ?? [];
  // Served from the app's own address, so the app in the frame keeps its cookies.
  await page.route('**/demo-stage', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: stageHtml(layout, htmlClass, sheets.join('\n')),
    }),
  );
  await page.goto('/demo-stage');
  const app = page.frame({ name: 'app' });
  if (!app) throw new Error('The stage has no app frame.');
  await app.goto('/');
  await app.getByRole('link', { name: 'Continue with email' }).waitFor();
  await page.evaluate(() => document.fonts.ready);

  const hide = (id: string, hidden: boolean) =>
    page.locator(id).evaluate((element, off) => {
      element.classList.toggle('hidden', off);
    }, hidden);
  const setWords = ({ title, line }: Caption) =>
    page.locator('#words').evaluate(
      (element, words) => {
        const [heading, text] = element.children;
        if (heading) heading.textContent = words.title;
        if (text) text.textContent = words.line;
      },
      { title, line },
    );

  await setWords(first);
  // The landing page's opening animation finishes too, so the first frame shows all of it.
  await app.evaluate(async () => {
    const opening = document
      .getAnimations()
      .filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity);
    await Promise.allSettled(opening.map((animation) => animation.finished));
  });
  await page.waitForTimeout(700);
  const recorder = await startRecording(page);

  return {
    app,
    phone: page.locator('#phone'),
    caption: async (caption) => {
      await hide('#words', true);
      await page.waitForTimeout(FADE);
      await setWords(caption);
      await hide('#words', false);
      await page.waitForTimeout(FADE);
    },
    cut: async (caption, work) => {
      await Promise.all([hide('#words', true), hide('iframe', true)]);
      await page.waitForTimeout(FADE);
      recorder.setSpeed(0);
      await work();
      await setWords(caption);
      // Images and fonts settle off camera too.
      await page.waitForTimeout(700);
      recorder.setSpeed(1);
      await Promise.all([hide('#words', false), hide('iframe', false)]);
      await page.waitForTimeout(FADE);
    },
    fast: async (times, work) => {
      recorder.setSpeed(times);
      await work();
      recorder.setSpeed(1);
    },
    endCard: async (lines, ms) => {
      await page.locator('#lines').evaluate((element, texts) => {
        element.replaceChildren(
          ...texts.map((text) => {
            const line = document.createElement('p');
            line.textContent = text;
            return line;
          }),
        );
      }, lines);
      await hide('#show', true);
      await page.waitForTimeout(FADE);
      await page.locator('#end').evaluate((element) => {
        element.style.opacity = '1';
      });
      await page.waitForTimeout(ms);
    },
    save: (file) => recorder.save(file),
  };
};
