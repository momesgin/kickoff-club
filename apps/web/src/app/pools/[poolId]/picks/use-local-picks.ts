'use client';

import { useCallback, useSyncExternalStore } from 'react';

import {
  localPicksKey,
  parseLocalPicks,
  saveLocalPicks,
} from '../../../../lib/picks/local-copy.ts';

import type { LocalPicksKind } from '../../../../lib/picks/local-copy.ts';
import type { Side } from '@kickoff/core';

type Picks = Readonly<Record<string, Side>>;

const NONE: Picks = {};
const listeners = new Set<() => void>();
// useSyncExternalStore needs the same object back while nothing changed. One entry per key, as
// the page reads two copies (the picks and what was last sent).
const cache = new Map<string, { raw: string | null; picks: Picks }>();

const read = (key: string): Picks => {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    // Storage blocked: behave as if nothing is stored.
  }
  let entry = cache.get(key);
  if (entry?.raw !== raw) {
    entry = { raw, picks: parseLocalPicks(raw) };
    cache.set(key, entry);
  }
  return entry.picks;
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
 * This device's copy of the player's picks for a round, or with `kind: 'sent'`, of the picks it
 * last saved. The server renders with none (it can't read the device), then the browser fills
 * them in.
 */
export const useLocalPicks = (
  membershipId: string,
  roundId: string,
  kind: LocalPicksKind = 'picks',
) => {
  const key = localPicksKey(membershipId, roundId, kind);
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
