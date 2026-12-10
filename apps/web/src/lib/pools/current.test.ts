import { describe, expect, it } from 'vitest';

import { choosePool, poolHref, poolIdInPath, switcherOf } from './current.ts';

const pools = [{ poolId: 'a' }, { poolId: 'b' }];
const id = '0b8a6f0e-6d8e-4c1a-9a51-2f6a3b9d7c10';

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

describe('poolHref', () => {
  it('builds a pool tab, My picks by default', () => {
    expect(poolHref('a')).toBe('/pools/a/picks');
    expect(poolHref('a', 'table')).toBe('/pools/a/table');
    expect(poolHref('a', 'results', '/15')).toBe('/pools/a/results/15');
  });
});

describe('poolIdInPath', () => {
  it('finds the pool in a pool page’s path', () => {
    expect(poolIdInPath(`/pools/${id}`)).toBe(id);
    expect(poolIdInPath(`/pools/${id}/results/15`)).toBe(id);
    expect(poolIdInPath(`/pools/${id.toUpperCase()}/table`)).toBe(id);
  });

  it('ignores other pages and anything that isn’t a pool id', () => {
    expect(poolIdInPath('/pools')).toBeUndefined();
    expect(poolIdInPath('/pools/new')).toBeUndefined();
    expect(poolIdInPath(`/pools/${id}x/picks`)).toBeUndefined();
    expect(poolIdInPath(`/profile/${id}`)).toBeUndefined();
  });
});

describe('switcherOf', () => {
  it('keeps only the ids and names that the browser needs', () => {
    const work = {
      poolId: 'b',
      poolName: 'Work pool',
      membershipId: 'm2',
      role: 'player' as const,
    };
    const rows = [{ poolId: 'a', poolName: 'Sunday Picks', membershipId: 'm1' }, work];
    expect(switcherOf(rows, work)).toEqual({
      current: { poolId: 'b', poolName: 'Work pool', admin: false },
      pools: [
        { poolId: 'a', poolName: 'Sunday Picks' },
        { poolId: 'b', poolName: 'Work pool' },
      ],
    });
  });

  it('marks pools the player runs', () => {
    const own = { poolId: 'a', poolName: 'Sunday Picks', role: 'co_admin' as const };
    expect(switcherOf([own], own).current.admin).toBe(true);
  });
});
