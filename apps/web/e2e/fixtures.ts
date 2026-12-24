import { test as base } from '@playwright/test';

import { installDismissedKey } from '../src/lib/pwa/dismissal.ts';

import type { Locator, Page } from '@playwright/test';

export interface DemoOptions {
  /** Set by the `demo` project: slower, with a circle on every tap and a video. */
  readonly demo: boolean;
}

interface TapOptions {
  readonly position?: { readonly x: number; readonly y: number };
}

interface DemoFixtures {
  /**
   * Taps an element, in its middle or at `position` (from its top left). In demo mode it first
   * scrolls there smoothly if needed, shows a circle where the finger goes, and waits a little
   * after.
   */
  readonly tap: (target: Locator, options?: TapOptions) => Promise<void>;
  /** Types into a field: at once, or in demo mode a key at a time, like a person. */
  readonly type: (target: Locator, text: string) => Promise<void>;
  /** Waits in demo mode only, so a viewer can see what happened. */
  readonly pause: (ms: number) => Promise<void>;
  /** Scrolls the page by this many pixels (up when negative), gently in demo mode. */
  readonly scroll: (pixels: number) => Promise<void>;
}

/** Hides the Next.js dev tools button, which would sit over the bottom bar in the videos. */
const hideDevTools = () => {
  document.addEventListener('DOMContentLoaded', () => {
    const style = document.createElement('style');
    style.textContent = 'nextjs-portal { display: none !important; }';
    document.head.append(style);
  });
};

/** The demo pointer's helpers on the page, set up by `demoPointer`. */
interface DemoPointer {
  /** Glides the pointer to a spot on the screen, at a speed that suits the distance. */
  kickoffDemoMove?: (x: number, y: number, pace: number) => Promise<void>;
  /** A circle that grows and fades where the finger taps. */
  kickoffDemoTap?: (x: number, y: number) => void;
}

/**
 * A pointer that stays on screen in the demos and glides to each tap, so a viewer can follow where
 * the next tap goes. It keeps its place across page loads, and is added only once the page is
 * running, so React never finds it while it starts the page.
 */
const demoPointer = () => {
  const key = 'kickoffDemoPointer';
  let pointer: HTMLDivElement | undefined;
  let at = { x: window.innerWidth / 2, y: window.innerHeight * 0.7 };
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? 'null') as typeof at | null;
    if (saved) at = saved;
  } catch {
    // A broken saved place: start from the default.
  }
  const place = ({ x, y }: typeof at) => `translate(${String(x)}px, ${String(y)}px)`;
  const ensure = () => {
    if (pointer?.isConnected) return pointer;
    pointer = document.createElement('div');
    Object.assign(pointer.style, {
      position: 'fixed',
      left: '-14px',
      top: '-14px',
      width: '28px',
      height: '28px',
      borderRadius: '50%',
      background: 'rgba(255, 255, 255, 0.45)',
      border: '2px solid rgba(255, 255, 255, 0.95)',
      boxShadow: '0 0 10px rgba(0, 0, 0, 0.45)',
      pointerEvents: 'none',
      zIndex: '2147483647',
      transform: place(at),
    });
    document.body.append(pointer);
    return pointer;
  };
  const helpers: DemoPointer = {
    kickoffDemoMove: async (x, y, pace) => {
      const element = ensure();
      const from = at;
      at = { x, y };
      sessionStorage.setItem(key, JSON.stringify(at));
      element.style.transform = place(at);
      const distance = Math.hypot(x - from.x, y - from.y);
      if (distance < 2) return;
      const duration = Math.min(900, Math.max(300, 250 + distance * 0.9)) * pace;
      await element.animate([{ transform: place(from) }, { transform: place(at) }], {
        duration,
        easing: 'ease-in-out',
      }).finished;
    },
    kickoffDemoTap: (x, y) => {
      ensure().animate(
        [
          { transform: `${place({ x, y })} scale(1)` },
          { transform: `${place({ x, y })} scale(0.75)` },
          { transform: `${place({ x, y })} scale(1)` },
        ],
        { duration: 300, easing: 'ease-out' },
      );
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
  };
  Object.assign(window, helpers);
};

/**
 * Scrolls an element to the middle of the screen at a person's pace, unless it's already well in
 * view: clear of the sticky tracker at the top and the tab bar at the bottom.
 */
/**
 * How slow the demo runs: every wait in it is this many times its length. `DEMO_PACE=1.5` makes it
 * slower still, and `DEMO_PACE=1` gives the old pace.
 */
const pace = Number(process.env.DEMO_PACE ?? '1.3');

/** A wait at the demo's pace. */
const wait = (page: Page, ms: number) => page.waitForTimeout(ms * pace);

const scrollGently = async (page: Page, target: Locator) => {
  const inView = await target.evaluate((element) => {
    const { top, bottom } = element.getBoundingClientRect();
    return top >= 140 && bottom <= window.innerHeight - 120;
  });
  if (inView) return;
  await target.evaluate((element) => {
    element.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  await wait(page, 900);
};

const showTap = async (page: Page, target: Locator, { position }: TapOptions) => {
  // A tap at a set place, like the backdrop of a sheet, needs no scrolling.
  if (!position) await scrollGently(page, target);
  const box = await target.boundingBox();
  if (!box) return;
  const point = [
    box.x + (position?.x ?? box.width / 2),
    box.y + (position?.y ?? box.height / 2),
    pace,
  ] as const;
  // The pointer glides there first, so the viewer sees where the tap goes.
  await page.evaluate(async ([x, y, speed]) => {
    await (window as unknown as DemoPointer).kickoffDemoMove?.(x, y, speed);
  }, point);
  await wait(page, 180);
  await page.evaluate(([x, y]) => {
    (window as unknown as DemoPointer).kickoffDemoTap?.(x, y);
  }, point);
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
      await page.addInitScript(demoPointer);
    }
    await provide(page);
  },
  tap: async ({ page, demo }, provide) => {
    await provide(async (target, options = {}) => {
      if (demo) {
        await showTap(page, target, options);
      }
      await target.click(options.position ? { position: options.position } : {});
      if (demo) await wait(page, 420);
    });
  },
  type: async ({ demo }, provide) => {
    await provide(async (target, text) => {
      if (demo) await target.pressSequentially(text, { delay: 90 * pace });
      else await target.fill(text);
    });
  },
  pause: async ({ page, demo }, provide) => {
    await provide(async (ms) => {
      if (demo) await wait(page, ms);
    });
  },
  scroll: async ({ page, demo }, provide) => {
    await provide(async (pixels) => {
      // Wheel steps from the middle of the screen, so it scrolls whatever scrolls there.
      const viewport = page.viewportSize();
      if (viewport) await page.mouse.move(viewport.width / 2, viewport.height / 2);
      const steps = demo ? Math.round(12 * pace) : 1;
      for (let step = 0; step < steps; step += 1) {
        await page.mouse.wheel(0, pixels / steps);
        if (demo) await wait(page, 40);
      }
      if (demo) await wait(page, 500);
    });
  },
});

export { expect } from '@playwright/test';
