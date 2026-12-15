'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/**
 * How often a live round reloads. Each load can also bring the scores up to date, at most once a
 * minute for everyone (`lib/live`), and shows the last update. Twice a minute means a new score
 * shows within about a minute and a half, not two (#254).
 */
const EVERY_MS = 30_000;

/** The longest wait a browser timer allows (about 24 days). */
const LONGEST_WAIT_MS = 2 ** 31 - 1;

/**
 * Reloads the page's data while a round is live, so scores and the round winner move on their
 * own. Only while the tab is visible: a phone in a pocket shouldn't keep the database awake.
 *
 * With `from` (a time in milliseconds), it waits until then before it starts: between match days
 * it reloads at the next kickoff and keeps going until the feed says the match is on (#435).
 */
export function LiveRefresh({ from }: { from?: number }) {
  const router = useRouter();

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    let wait: ReturnType<typeof setTimeout> | undefined;
    const poll = () => {
      timer ??= setInterval(() => {
        router.refresh();
      }, EVERY_MS);
    };
    const start = () => {
      const delay = from === undefined ? 0 : from - Date.now();
      if (delay <= 0) {
        poll();
        return;
      }
      wait ??= setTimeout(
        () => {
          wait = undefined;
          router.refresh();
          poll();
        },
        Math.min(delay, LONGEST_WAIT_MS),
      );
    };
    const stop = () => {
      clearInterval(timer);
      timer = undefined;
      clearTimeout(wait);
      wait = undefined;
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        if (from === undefined || from <= Date.now()) router.refresh();
        start();
      } else {
        stop();
      }
    };

    if (document.visibilityState === 'visible') start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [router, from]);

  return null;
}
