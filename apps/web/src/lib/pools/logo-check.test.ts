import { describe, expect, it } from 'vitest';

import { checkRows, checkSummary, pickTeam, saveLabel } from './logo-check.ts';

const teams = [
  { id: 'ars', name: 'Arsenal', shortName: 'Arsenal', code: 'ARS' },
  { id: 'mci', name: 'Manchester City', shortName: 'Man City', code: 'MCI' },
  { id: 'mun', name: 'Manchester United', shortName: 'Man Utd', code: 'MUN' },
  { id: 'che', name: 'Chelsea', shortName: 'Chelsea', code: 'CHE' },
];

const files = (...names: string[]) => names.map((name, i) => ({ key: String(i), name }));

describe('checkRows', () => {
  it('puts the files that need a look first and only gives clear matches a team', () => {
    expect(checkRows(files('arsenal.png', 'man.png', 'crest-v2.png'), teams)).toEqual([
      { key: '1', name: 'man.png', teamId: '', status: 'check', candidates: ['mci', 'mun'] },
      { key: '2', name: 'crest-v2.png', teamId: '', status: 'none', candidates: [] },
      { key: '0', name: 'arsenal.png', teamId: 'ars', status: 'matched', candidates: ['ars'] },
    ]);
  });
});

describe('pickTeam', () => {
  it('gives the team to one file only', () => {
    const rows = checkRows(files('chelsea.png', 'blues.png'), teams);
    const picked = pickTeam(rows, '1', 'che');
    expect(picked.find((row) => row.key === '1')?.teamId).toBe('che');
    expect(picked.find((row) => row.key === '0')?.teamId).toBe('');
  });

  it('leaves a file out when the admin chooses no team', () => {
    const rows = pickTeam(checkRows(files('arsenal.png'), teams), '0', '');
    expect(rows[0]?.teamId).toBe('');
    expect(saveLabel(rows)).toBe('Save 0 images');
  });
});

describe('checkSummary', () => {
  it('counts what is matched and what is left', () => {
    const rows = checkRows(files('arsenal.png', 'man.png'), teams);
    expect(checkSummary(rows)).toBe('2 files · 1 matched · 1 to check');
    expect(saveLabel(rows)).toBe('Save 1 image');
    expect(checkSummary(pickTeam(rows, '1', 'mun'))).toBe('2 files · all matched');
    expect(checkSummary(rows, 'logo')).toBe('2 logos · 1 matched · 1 to check');
  });
});
