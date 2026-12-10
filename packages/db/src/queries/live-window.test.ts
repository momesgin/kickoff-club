import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createTestDatabase, fixtures } from '../testing/index.ts';
import { findScoreWindow } from './live-window.ts';

import type { DatabaseConnection } from '../database.ts';

const at = (iso: string) => new Date(iso);

describe('findScoreWindow', () => {
  let connection: DatabaseConnection;
  let roundId: string;
  let otherRoundId: string;

  beforeAll(async () => {
    connection = await createTestDatabase();
    const make = fixtures(connection.db);
    roundId = (await make.round(15, { externalId: 'PL' })).id;
    otherRoundId = (await make.round(15, { externalId: 'PD' })).id;
    // Saturday: 12:30 finished, 15:00 live, 17:30 still to come. Sunday 14:00. One postponed.
    await make.match({ roundId, kickoffAt: at('2026-12-12T12:30:00Z'), status: 'finished' });
    await make.match({ roundId, kickoffAt: at('2026-12-12T15:00:00Z'), status: 'live' });
    await make.match({ roundId, kickoffAt: at('2026-12-12T17:30:00Z') });
    await make.match({ roundId, kickoffAt: at('2026-12-13T14:00:00Z') });
    await make.match({ roundId, kickoffAt: at('2026-12-12T15:00:00Z'), status: 'postponed' });
    // Another competition's match never opens this one's window.
    await make.match({ roundId: otherRoundId, kickoffAt: at('2026-12-10T20:00:00Z') });
  });

  afterAll(async () => {
    await connection.close();
  });

  const window = (iso: string, code = 'PL') => findScoreWindow(connection.db, code, at(iso));

  it('is closed before the first kickoff', async () => {
    expect(await window('2026-12-12T12:29:00Z')).toBeNull();
  });

  it('opens at kickoff', async () => {
    expect(await window('2026-12-12T12:30:00Z')).toEqual({
      from: '2026-12-12',
      to: '2026-12-12',
      matches: 1,
    });
  });

  it('covers every match on or just finished, but not postponed ones', async () => {
    expect(await window('2026-12-12T15:10:00Z')).toEqual({
      from: '2026-12-12',
      to: '2026-12-12',
      matches: 2,
    });
  });

  it('keeps a finished match for three hours after kickoff, then lets it go', async () => {
    expect((await window('2026-12-12T15:29:00Z'))?.matches).toBe(2);
    expect((await window('2026-12-12T15:31:00Z'))?.matches).toBe(1);
  });

  it('keeps polling a match that never reported full time, for up to 12 hours', async () => {
    // The 15:00 match is still "live" and the 17:30 one never left "scheduled".
    expect((await window('2026-12-13T02:59:00Z'))?.matches).toBe(2);
    expect((await window('2026-12-13T03:01:00Z'))?.matches).toBe(1);
    expect(await window('2026-12-13T05:31:00Z')).toBeNull();
  });

  it('opens again for the next day', async () => {
    expect(await window('2026-12-13T14:05:00Z')).toEqual({
      from: '2026-12-13',
      to: '2026-12-13',
      matches: 1,
    });
  });

  it('only looks at the given competition', async () => {
    expect(await window('2026-12-10T20:30:00Z', 'PL')).toBeNull();
    expect((await window('2026-12-10T20:30:00Z', 'PD'))?.matches).toBe(1);
  });
});
