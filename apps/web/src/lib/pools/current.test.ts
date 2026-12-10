import { describe, expect, it } from 'vitest';

import { choosePool, openPoolHref, poolDestination, switcherOf } from './current.ts';

const pools = [{ poolId: 'a' }, { poolId: 'b' }];

describe('choosePool', () => {
  it('picks the pool the cookie names', () => {
    expect(choosePool(pools, 'b')).toEqual({ poolId: 'b' });
  });

  it('falls back to the first pool when the cookie is missing or names another pool', () => {
    expect(choosePool(pools, undefined)).toEqual({ poolId: 'a' });
    expect(choosePool(pools, 'someone-elses')).toEqual({ poolId: 'a' });
  });

  it('gives nothing to a player with no pool', () => {
    expect(choosePool<{ poolId: string }>([], 'a')).toBeUndefined();
  });
});

describe('poolDestination', () => {
  it('accepts the player tabs only', () => {
    expect(poolDestination('table')).toBe('table');
    expect(poolDestination('results')).toBe('results');
    expect(poolDestination(null)).toBe('picks');
    expect(poolDestination('https://evil.example')).toBe('picks');
  });
});

describe('openPoolHref', () => {
  it('goes to My picks unless told otherwise', () => {
    expect(openPoolHref('a')).toBe('/pools/a');
    expect(openPoolHref('a', 'table')).toBe('/pools/a?to=table');
  });
});

describe('switcherOf', () => {
  it('keeps only the ids and names that the browser needs', () => {
    const work = { poolId: 'b', poolName: 'Work pool', membershipId: 'm2' };
    const rows = [{ poolId: 'a', poolName: 'Sunday Picks', membershipId: 'm1' }, work];
    expect(switcherOf(rows, work)).toEqual({
      current: { poolId: 'b', poolName: 'Work pool' },
      pools: [
        { poolId: 'a', poolName: 'Sunday Picks' },
        { poolId: 'b', poolName: 'Work pool' },
      ],
    });
  });
});
