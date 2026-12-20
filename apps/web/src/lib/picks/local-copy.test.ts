// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { fullScore, localPicksKey, parseLocalPicks, saveLocalPicks } from './local-copy.ts';

describe('local copy of picks', () => {
  it('keys the copy by player and round', () => {
    expect(localPicksKey('u1', 'r1')).toBe('kickoff:picks:u1:r1');
  });

  it('reads back what it saved, the tap and the score apart', () => {
    const store = new Map<string, string>();
    const storage = { setItem: (k: string, v: string) => store.set(k, v) };

    saveLocalPicks(storage, 'k', {
      a: { tap: 'home', score: { home: 2, away: 1 } },
      b: { score: { home: 0, away: null } },
      c: { tap: 'away' },
    });

    expect(parseLocalPicks(store.get('k') ?? null)).toEqual({
      a: { tap: 'home', score: { home: 2, away: 1 } },
      b: { score: { home: 0, away: null } },
      c: { tap: 'away' },
    });
  });

  it('reads a copy from before score picks as taps, and drops a Draw', () => {
    expect(parseLocalPicks('{"a":"home","b":"draw","c":"away"}')).toEqual({
      a: { tap: 'home' },
      c: { tap: 'away' },
    });
  });

  it.each([null, '', 'not json', '[]', '"home"', 'null'])('starts empty from %j', (raw) => {
    expect(parseLocalPicks(raw)).toEqual({});
  });

  it('drops anything that isn’t a tap or a score', () => {
    expect(
      parseLocalPicks(
        JSON.stringify({
          a: 'maybe',
          b: 3,
          c: { tap: 'draw', score: { home: 21, away: 0 } },
          d: { score: { home: null, away: null } },
          e: { tap: 'home', score: 'two' },
        }),
      ),
    ).toEqual({ e: { tap: 'home' } });
  });

  it('keeps going when storage refuses to save', () => {
    const storage = {
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    expect(() => {
      saveLocalPicks(storage, 'k', { a: { tap: 'home' } });
    }).not.toThrow();
  });
});

describe('fullScore', () => {
  it('is the score once both boxes are filled in', () => {
    expect(fullScore({ home: 0, away: 3 })).toEqual({ home: 0, away: 3 });
    expect(fullScore({ home: 1, away: null })).toBeNull();
    expect(fullScore(undefined)).toBeNull();
    expect(fullScore({ home: 21, away: 0 })).toBeNull();
  });
});
