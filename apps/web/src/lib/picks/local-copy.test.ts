// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { localPicksKey, parseLocalPicks, saveLocalPicks } from './local-copy.ts';

describe('local copy of picks', () => {
  it('keys the copy by membership and round', () => {
    expect(localPicksKey('m1', 'r1')).toBe('kickoff:picks:m1:r1');
  });

  it('reads back what it saved', () => {
    const store = new Map<string, string>();
    const storage = { setItem: (k: string, v: string) => store.set(k, v) };

    saveLocalPicks(storage, 'k', { a: 'home', b: 'away' });

    expect(parseLocalPicks(store.get('k') ?? null)).toEqual({ a: 'home', b: 'away' });
  });

  it.each([null, '', 'not json', '[]', '"home"', 'null'])('starts empty from %j', (raw) => {
    expect(parseLocalPicks(raw)).toEqual({});
  });

  it('drops anything that isn’t a side', () => {
    expect(parseLocalPicks('{"a":"home","b":"maybe","c":3}')).toEqual({ a: 'home' });
  });

  it('keeps going when storage refuses to save', () => {
    const storage = {
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    expect(() => {
      saveLocalPicks(storage, 'k', { a: 'home' });
    }).not.toThrow();
  });
});
