import { describe, expect, it } from 'vitest';

import { matchLogoNames, normaliseLogoName } from './matching.ts';

import type { MatchableTeam } from './matching.ts';

const team = (id: string, name: string, shortName: string, code: string): MatchableTeam => ({
  id,
  name,
  shortName,
  code,
});

const premierLeague = [
  team('ars', 'Arsenal', 'Arsenal', 'ARS'),
  team('avl', 'Aston Villa', 'Aston Villa', 'AVL'),
  team('bou', 'AFC Bournemouth', 'Bournemouth', 'BOU'),
  team('bha', 'Brighton & Hove Albion', 'Brighton', 'BHA'),
  team('che', 'Chelsea', 'Chelsea', 'CHE'),
  team('cry', 'Crystal Palace', 'Crystal Palace', 'CRY'),
  team('mci', 'Manchester City', 'Man City', 'MCI'),
  team('mun', 'Manchester United', 'Man Utd', 'MUN'),
  team('nfo', 'Nottingham Forest', "Nott'm Forest", 'NFO'),
  team('tot', 'Tottenham Hotspur', 'Spurs', 'TOT'),
  team('wol', 'Wolverhampton Wanderers', 'Wolves', 'WOL'),
];

const match = (name: string) => matchLogoNames([name], premierLeague)[0];

describe('normaliseLogoName', () => {
  it('drops the extension, case, accents, punctuation and noise words', () => {
    expect(normaliseLogoName('Arsenal_FC-Crest_2024 (v2).PNG')).toBe('arsenal');
    expect(normaliseLogoName('brighton-&-hove-albion-logo-512x512.webp')).toBe(
      'brighton hove albion',
    );
    expect(normaliseLogoName('Atlético Madrid badge.svg')).toBe('atletico madrid');
    expect(normaliseLogoName('logo.png')).toBe('');
  });
});

describe('matchLogoNames', () => {
  it.each([
    ['arsenal.png', 'ars'],
    ['Arsenal-FC-crest-final-v2.png', 'ars'],
    ['ARS.webp', 'ars'],
    ['aston_villa_logo.svg', 'avl'],
    ['villa.png', 'avl'],
    ['bournemouth.png', 'bou'],
    ['Brighton & Hove Albion.png', 'bha'],
    ['brighton.png', 'bha'],
    ['man-utd.png', 'mun'],
    ['Man City.png', 'mci'],
    ['spurs.png', 'tot'],
    ['wolves.png', 'wol'],
    ['nottm-forest.png', 'nfo'],
    ['palace.png', 'cry'],
    ['chelsea home kit logo.png', 'che'],
  ])('matches %s', (name, teamId) => {
    expect(match(name)).toEqual({ status: 'matched', teamId });
  });

  it('asks the admin when the name fits more than one team', () => {
    expect(match('man.png')).toEqual({ status: 'check', candidates: ['mci', 'mun'] });
    expect(match('manchester.png')).toEqual({ status: 'check', candidates: ['mci', 'mun'] });
  });

  it('asks the admin about a small typing slip rather than guessing', () => {
    expect(match('arsnal.png')).toEqual({ status: 'check', candidates: ['ars'] });
  });

  it('finds nothing for names that say nothing about a team', () => {
    expect(match('crest-final-v2.png')).toEqual({ status: 'none' });
    expect(match('IMG_2041.jpg')).toEqual({ status: 'none' });
    expect(match('liverpool.png')).toEqual({ status: 'none' });
  });

  it('gives a team to the better of two files and asks about the other', () => {
    expect(matchLogoNames(['chelsea-away.png', 'chelsea.png'], premierLeague)).toEqual([
      { status: 'check', candidates: ['che'] },
      { status: 'matched', teamId: 'che' },
    ]);
    expect(matchLogoNames(['spurs.png', 'spurs.png'], premierLeague)).toEqual([
      { status: 'matched', teamId: 'tot' },
      { status: 'check', candidates: ['tot'] },
    ]);
  });

  it('works for names made up for pieces of one image (#212)', () => {
    expect(matchLogoNames(['Arsenal', 'Wolves', ''], premierLeague)).toEqual([
      { status: 'matched', teamId: 'ars' },
      { status: 'matched', teamId: 'wol' },
      { status: 'none' },
    ]);
  });
});
