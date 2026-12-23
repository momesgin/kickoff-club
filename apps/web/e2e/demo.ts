import type { BrowserContext, Locator, Page } from 'playwright';

/**
 * Demo mode (`pnpm e2e:demo`): the same tests, slowed down to a person's pace, with a circle on
 * every tap and a video of each test in `e2e/videos`. Without it the tests run at full speed.
 */
export const DEMO = process.env.KICKOFF_DEMO === '1';

export const videoDir = new URL('videos/', import.meta.url).pathname;

/** Waits in demo mode only, so a viewer can see what happened. */
export const pause = async (page: Page, ms: number) => {
  if (DEMO) await page.waitForTimeout(ms);
};

/** Draws the tap circles. Test code only: the app has no such thing. */
const tapCircles = () => {
  Object.assign(window, {
    kickoffDemoTap: (x: number, y: number) => {
      const dot = document.createElement('div');
      Object.assign(dot.style, {
        position: 'fixed',
        left: `${String(x - 22)}px`,
        top: `${String(y - 22)}px`,
        width: '44px',
        height: '44px',
        borderRadius: '50%',
        background: 'rgba(255, 255, 255, 0.35)',
        border: '2px solid rgba(255, 255, 255, 0.9)',
        boxShadow: '0 0 12px rgba(0, 0, 0, 0.4)',
        pointerEvents: 'none',
        zIndex: '2147483647',
      });
      document.body.append(dot);
      dot.animate(
        [
          { transform: 'scale(0.6)', opacity: 1 },
          { transform: 'scale(1.2)', opacity: 0 },
        ],
        { duration: 600, easing: 'ease-out' },
      ).onfinish = () => {
        dot.remove();
      };
    },
  });
};

/** Sets up a context for demo mode: the tap circles on every page. */
export const prepareDemo = async (context: BrowserContext) => {
  if (DEMO) await context.addInitScript(tapCircles);
};

/** Taps an element; in demo mode with a circle where the finger goes, and a short wait after. */
export const tap = async (target: Locator) => {
  if (DEMO) {
    await target.scrollIntoViewIfNeeded();
    const box = await target.boundingBox();
    if (box) {
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      await target.page().evaluate(
        ([left, top]) => {
          (
            window as unknown as { kickoffDemoTap?: (x: number, y: number) => void }
          ).kickoffDemoTap?.(left, top);
        },
        [x, y] as const,
      );
    }
    await target.page().waitForTimeout(180);
  }
  await target.click();
  await pause(target.page(), 420);
};
