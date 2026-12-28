import { test as base } from '@playwright/test';

import { installDismissedKey } from '../src/lib/pwa/dismissal.ts';

import type { Locator, Page } from '@playwright/test';

export interface DemoOptions {
  /** Set by the `demo` project: slower, with a circle on every tap and a video. */
  readonly demo: boolean;
  /**
   * How slow the demo runs: every wait in it is this many times its length. `DEMO_PACE=1.5` makes
   * the scenes slower still, and `DEMO_PACE=1` gives the first pace.
   */
  readonly pace: number;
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
  /**
   * Scrolls the page by this many pixels (up when negative), gently in demo mode. The pointer is over
   * `over` when given (the phone in a video), or the middle of the page.
   */
  readonly scroll: (pixels: number, over?: Locator) => Promise<void>;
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
  // A sheet is a modal dialog, which the browser draws above the whole page. Popovers go in that
  // same top layer, newest on top, so showing one again puts it over a sheet that opened since.
  const onTop = (element: HTMLElement) => {
    element.popover = 'manual';
    if (element.matches(':popover-open')) element.hidePopover();
    element.showPopover();
  };
  const ensure = () => {
    if (pointer?.isConnected) {
      onTop(pointer);
      return pointer;
    }
    pointer = document.createElement('div');
    Object.assign(pointer.style, {
      position: 'fixed',
      inset: 'auto',
      margin: '0',
      padding: '0',
      left: '-14px',
      top: '-14px',
      width: '28px',
      height: '28px',
      borderRadius: '50%',
      background: 'rgba(255, 255, 255, 0.45)',
      border: '2px solid rgba(255, 255, 255, 0.95)',
      boxShadow: '0 0 10px rgba(0, 0, 0, 0.45)',
      pointerEvents: 'none',
      transform: place(at),
    });
    document.body.append(pointer);
    onTop(pointer);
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
        inset: 'auto',
        margin: '0',
        padding: '0',
        left: `${String(x - 22)}px`,
        top: `${String(y - 22)}px`,
        width: '44px',
        height: '44px',
        borderRadius: '50%',
        background: 'rgba(255, 255, 255, 0.35)',
        border: '2px solid rgba(255, 255, 255, 0.9)',
        boxShadow: '0 0 12px rgba(0, 0, 0, 0.4)',
        pointerEvents: 'none',
      });
      document.body.append(dot);
      onTop(dot);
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
const scrollGently = async (page: Page, target: Locator, pace: number) => {
  const inView = await target.evaluate((element) => {
    // The tab bar stays on screen, so a tap there mustn't move the page. A sheet does too, but what
    // is in it can scroll.
    for (let at: Element | null = element; at && at.tagName !== 'DIALOG'; at = at.parentElement) {
      if (['fixed', 'sticky'].includes(getComputedStyle(at).position)) return true;
    }
    const { top, bottom } = element.getBoundingClientRect();
    return top >= 140 && bottom <= window.innerHeight - 120;
  });
  if (inView) return;
  await target.evaluate((element) => {
    element.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  await page.waitForTimeout(900 * pace);
};

const showTap = async (page: Page, target: Locator, { position }: TapOptions, pace: number) => {
  // A tap at a set place, like the backdrop of a sheet, needs no scrolling.
  if (!position) await scrollGently(page, target, pace);
  // The place inside the target's own frame, where the pointer is drawn: in the videos the app
  // runs in a frame that is scaled up, so the place on the whole page is a different one.
  const place = [position?.x, position?.y, pace] as const;
  // The pointer glides there first, so the viewer sees where the tap goes.
  await target.evaluate(async (element, [x, y, speed]) => {
    const box = element.getBoundingClientRect();
    const left = box.left + (x ?? box.width / 2);
    const top = box.top + (y ?? box.height / 2);
    await (window as unknown as DemoPointer).kickoffDemoMove?.(left, top, speed);
  }, place);
  await page.waitForTimeout(180 * pace);
  await target.evaluate((element, [x, y]) => {
    const box = element.getBoundingClientRect();
    const left = box.left + (x ?? box.width / 2);
    const top = box.top + (y ?? box.height / 2);
    (window as unknown as DemoPointer).kickoffDemoTap?.(left, top);
  }, place);
};

export const test = base.extend<DemoOptions & DemoFixtures>({
  demo: [false, { option: true }],
  pace: [1, { option: true }],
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
  tap: async ({ page, demo, pace }, provide) => {
    await provide(async (target, options = {}) => {
      if (demo) {
        await showTap(page, target, options, pace);
      }
      await target.click(options.position ? { position: options.position } : {});
      if (demo) await page.waitForTimeout(420 * pace);
    });
  },
  type: async ({ demo, pace }, provide) => {
    await provide(async (target, text) => {
      if (demo) await target.pressSequentially(text, { delay: 90 * pace });
      else await target.pressSequentially(text);
    });
  },
  pause: async ({ page, demo, pace }, provide) => {
    await provide(async (ms) => {
      if (demo) await page.waitForTimeout(ms * pace);
    });
  },
  scroll: async ({ page, demo, pace }, provide) => {
    await provide(async (pixels, over) => {
      // Wheel steps from the middle of the screen, so it scrolls whatever scrolls there.
      const box = over ? await over.boundingBox() : { x: 0, y: 0, ...page.viewportSize() };
      if (box?.width && box.height) {
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      }
      const steps = demo ? Math.round(12 * pace) : 1;
      for (let step = 0; step < steps; step += 1) {
        await page.mouse.wheel(0, pixels / steps);
        if (demo) await page.waitForTimeout(40 * pace);
      }
      if (demo) await page.waitForTimeout(500 * pace);
    });
  },
});

export { expect } from '@playwright/test';
