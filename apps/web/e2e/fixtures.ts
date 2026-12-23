import { test as base } from '@playwright/test';

import { installDismissedKey } from '../src/lib/pwa/dismissal.ts';

import type { Locator, Page } from '@playwright/test';

export interface DemoOptions {
  /** Set by the `demo` project: slower, with a circle on every tap and a video. */
  readonly demo: boolean;
}

interface DemoFixtures {
  /** Taps an element; in demo mode with a circle where the finger goes, and a short wait. */
  readonly tap: (target: Locator) => Promise<void>;
  /** Waits in demo mode only, so a viewer can see what happened. */
  readonly pause: (ms: number) => Promise<void>;
}

/** Hides the Next.js dev tools button, which would sit over the bottom bar in the videos. */
const hideDevTools = () => {
  document.addEventListener('DOMContentLoaded', () => {
    const style = document.createElement('style');
    style.textContent = 'nextjs-portal { display: none !important; }';
    document.head.append(style);
  });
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

const showTap = async (page: Page, target: Locator) => {
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  if (!box) return;
  await page.evaluate(
    ([x, y]) => {
      (window as unknown as { kickoffDemoTap?: (x: number, y: number) => void }).kickoffDemoTap?.(
        x,
        y,
      );
    },
    [box.x + box.width / 2, box.y + box.height / 2] as const,
  );
};

export const test = base.extend<DemoOptions & DemoFixtures>({
  demo: [false, { option: true }],
  // Playwright hands each fixture a function to give its value: `provide`, not React's `use`.
  page: async ({ page, demo }, provide) => {
    // The install banner is closed, as if the player had closed it, so it doesn't cover the
    // matches. A scene about installing can open a page without this.
    await page.addInitScript((key) => {
      window.localStorage.setItem(key, String(Date.now()));
    }, installDismissedKey);
    if (demo) {
      await page.addInitScript(hideDevTools);
      await page.addInitScript(tapCircles);
    }
    await provide(page);
  },
  tap: async ({ page, demo }, provide) => {
    await provide(async (target) => {
      if (demo) {
        await showTap(page, target);
        await page.waitForTimeout(180);
      }
      await target.click();
      if (demo) await page.waitForTimeout(420);
    });
  },
  pause: async ({ page, demo }, provide) => {
    await provide(async (ms) => {
      if (demo) await page.waitForTimeout(ms);
    });
  },
});

export { expect } from '@playwright/test';
