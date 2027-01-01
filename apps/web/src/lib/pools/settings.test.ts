import { describe, expect, it } from 'vitest';

import { prizeNoteSchema, settingsView } from './settings.ts';

import type { PoolSettings } from '@kickoff/db';

const settings: PoolSettings = {
  name: 'Sunday Picks',
  prizeNote: null,
  visibility: 'private',
  joinApproval: false,
  competitionName: 'Premier League',
  competitionSlug: 'premier-league',
  seasonName: '2026/27',
  roundLabel: 'Matchweek',
  pickStyle: 'home_away',
  pointsPerCorrectPick: 1,
  missedPickPoints: 0,
  startsFrom: null,
  firstRound: 1,
  rulesLocked: true,
};

describe('settingsView', () => {
  it('says the rules in plain words and that they are locked', () => {
    const view = settingsView(settings);
    expect(view.competition).toBe('Premier League 2026/27');
    expect(view.rules.map((rule) => `${rule.label}: ${rule.hint}`)).toEqual([
      'Picks: Home or Away · a draw counts for away',
      'Points: 1 point per correct pick · 0 points for a missed pick',
      'Deadline: First kickoff of each matchweek',
      'Postponed matches: Count when played · picks stay locked',
      'Season start: Whole season',
    ]);
    expect(view.lockNote).toBe(
      'Rules locked when Matchweek 1 kicked off, so the table stays fair.',
    );
  });

  it('covers a later start, score picks and rules not locked yet', () => {
    const view = settingsView({
      ...settings,
      pickStyle: 'score',
      pointsPerCorrectPick: 3,
      startsFrom: 16,
      firstRound: 16,
      rulesLocked: false,
    });
    expect(view.rules[0]?.hint).toBe('The score of each match');
    expect(view.rules[1]?.hint).toBe('3 points for the exact score · 1 point for the right result');
    expect(view.rules[4]?.hint).toBe('From Matchweek 16');
    expect(view.lockNote).toBe('Rules lock when Matchweek 16 kicks off.');
    expect(settingsView({ ...settings, firstRound: null }).lockNote).toBeNull();
  });
});

describe('prizeNoteSchema', () => {
  it('trims, and treats an empty box as no note', () => {
    expect(prizeNoteSchema.parse('  £20 each  ')).toBe('£20 each');
    expect(prizeNoteSchema.parse('   ')).toBeUndefined();
    expect(prizeNoteSchema.safeParse('x'.repeat(121)).success).toBe(false);
  });
});
