'use client';

import { useCallback, useSyncExternalStore } from 'react';

import {
  localPicksKey,
  parseLocalPicks,
  saveLocalPicks,
} from '../../../../lib/picks/local-copy.ts';

import type { Side } from '@kickoff/core';

type Picks = Readonly<Record<string, Side>>;

const NONE: Picks = {};
const listeners = new Set<() => void>();
// useSyncExternalStore needs the same object back while nothing changed.
let cached: { key: string; raw: string | null; picks: Picks } | null = null;

const read = (key: string): Picks => {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    // Storage blocked: behave as if nothing is stored.
  }
  if (cached?.key !== key || cached.raw !== raw) cached = { key, raw, picks: parseLocalPicks(raw) };
  return cached.picks;
};

const subscribe = (onChange: () => void) => {
  listeners.add(onChange);
  // Another tab changed its picks.
  window.addEventListener('storage', onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener('storage', onChange);
  };
};

/**
 * This device's copy of the player's picks for a round. The server renders with none (it can't
 * read the device), then the browser fills them in.
 */
export const useLocalPicks = (membershipId: string, roundId: string) => {
  const key = localPicksKey(membershipId, roundId);
  const picks = useSyncExternalStore(
    subscribe,
    () => read(key),
    () => NONE,
  );
  const setPicks = useCallback(
    (next: Picks) => {
      saveLocalPicks(window.localStorage, key, next);
      for (const listener of listeners) listener();
    },
    [key],
  );
  return [picks, setPicks] as const;
};
