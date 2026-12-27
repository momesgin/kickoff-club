import { describe, expect, it } from 'vitest';

import { loadSyncEnv } from './env.ts';

describe('loadSyncEnv', () => {
  it('reads the API key', () => {
    expect(loadSyncEnv({ FOOTBALL_DATA_API_KEY: 'abc' })).toEqual({ FOOTBALL_DATA_API_KEY: 'abc' });
  });

  it('reads the optional Big Balls key, and treats an empty one as missing', () => {
    expect(loadSyncEnv({ FOOTBALL_DATA_API_KEY: 'abc', BIGBALLS_API_KEY: 'bb' })).toEqual({
      FOOTBALL_DATA_API_KEY: 'abc',
      BIGBALLS_API_KEY: 'bb',
    });
    expect(loadSyncEnv({ FOOTBALL_DATA_API_KEY: 'abc', BIGBALLS_API_KEY: '' })).toEqual({
      FOOTBALL_DATA_API_KEY: 'abc',
    });
  });

  it('stops with a clear message when the key is missing', () => {
    expect(() => loadSyncEnv({})).toThrow(/FOOTBALL_DATA_API_KEY/);
  });
});
