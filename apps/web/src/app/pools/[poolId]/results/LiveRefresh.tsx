'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/**
 * How often a live round reloads. Each load can also bring the scores up to date, at most once a
 * minute for everyone (`lib/live`), and shows the last update. Twice a minute means a new score
 * shows within about a minute and a half, not two (#254).
 */
const EVERY_MS = 30_000;

/**
 * Reloads the page's data while a round is live, so scores and the round winner move on their
 * own. Only while the tab is visible: a phone in a pocket shouldn't keep the database awake.
 */
export function LiveRefresh() {
  const router = useRouter();

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    const start = () => {
      timer ??= setInterval(() => {
        router.refresh();
      }, EVERY_MS);
    };
    const stop = () => {
      clearInterval(timer);
      timer = undefined;
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        router.refresh();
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
  }, [router]);

  return null;
}
