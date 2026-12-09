// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { groupByKickoff, shirtColours } from './view.ts';

const team = (shortName: string, mainColour: string, backupColour = '#FFFFFF') => ({
  shortName,
  mainColour,
  backupColour,
});
const arsenal = team('Arsenal', '#DB0007');
const liverpool = team('Liverpool', '#C8102E', '#FFFFFF');
const chelsea = team('Chelsea', '#034694');
const spurs = team('Spurs', '#FFFFFF', '#132257');

describe('shirtColours', () => {
  it('keeps both main colours when they’re easy to tell apart', () => {
    expect(shirtColours(arsenal, chelsea)).toEqual({ home: '#DB0007', away: '#034694' });
  });

  it('puts the away team in its backup colour when the kits clash', () => {
    expect(shirtColours(arsenal, liverpool)).toEqual({ home: '#DB0007', away: '#FFFFFF' });
  });
});

describe('groupByKickoff', () => {
  const match = (id: string, iso: string, home = arsenal, away = chelsea) => ({
    id,
    kickoffAt: new Date(iso),
    status: 'scheduled' as const,
    home,
    away,
  });

  it('groups matches under one heading per kickoff, in kickoff order', () => {
    const groups = groupByKickoff(
      [
        match('late', '2026-12-13T16:30:00Z'),
        match('early', '2026-12-13T12:30:00Z'),
        match('also-early', '2026-12-13T12:30:00Z', spurs, liverpool),
      ],
      'Europe/London',
    );

    expect(groups.map((g) => [g.label, g.matches.map((m) => m.id)])).toEqual([
      ['Sun 13 Dec · 12:30', ['early', 'also-early']],
      ['Sun 13 Dec · 16:30', ['late']],
    ]);
  });

  it('labels each kickoff in the player’s own time zone', () => {
    const [group] = groupByKickoff([match('m', '2026-12-13T07:30:00Z')], 'America/Los_Angeles');
    expect(group?.label).toBe('Sat 12 Dec · 23:30');
  });

  it('marks only scheduled matches as pickable', () => {
    const groups = groupByKickoff(
      [
        match('on', '2026-12-13T12:30:00Z'),
        { ...match('off', '2026-12-13T12:30:00Z'), status: 'postponed' as const },
      ],
      'UTC',
    );
    expect(groups[0]?.matches.map((m) => [m.id, m.pickable])).toEqual([
      ['on', true],
      ['off', false],
    ]);
  });

  it('shows team short names', () => {
    const [group] = groupByKickoff([match('m', '2026-12-13T12:30:00Z', spurs, arsenal)], 'UTC');
    expect(group?.matches[0]).toMatchObject({
      home: { name: 'Spurs', colour: '#FFFFFF' },
      away: { name: 'Arsenal', colour: '#DB0007' },
    });
  });
});
