// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { sideLeagues } from './side.ts';

const pool = (poolId: string, poolName: string) => ({
  poolId,
  poolName,
  competitionSlug: 'premier-league',
  logoVersion: null,
});

describe('sideLeagues', () => {
  it('gives the place, the table size and the points after the latest scored round', () => {
    const [row] = sideLeagues([pool('a', 'Brothers')], new Map([['a', 10]]), [
      { poolId: 'a', rank: 1, totalPoints: 94, shared: false },
    ]);
    expect(row).toMatchObject({
      name: 'Brothers',
      meta: '1st of 10 · 94 pts',
      href: '/leagues/a/table',
    });
  });

  it('marks a shared place and says pt for one point', () => {
    const [row] = sideLeagues([pool('a', 'Office')], new Map([['a', 6]]), [
      { poolId: 'a', rank: 5, totalPoints: 1, shared: true },
    ]);
    expect(row?.meta).toBe('=5th of 6 · 1 pt');
  });

  it('says so when no round is scored yet', () => {
    const [row] = sideLeagues([pool('a', 'EPL')], new Map([['a', 1480]]), []);
    expect(row?.meta).toBe('No round scored yet');
  });

  it('keeps the leagues in the order given', () => {
    const rows = sideLeagues([pool('b', 'B'), pool('a', 'A')], new Map(), []);
    expect(rows.map((row) => row.name)).toEqual(['B', 'A']);
  });
});
