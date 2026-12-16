import { describe, expect, it } from 'vitest';

import { defaultLogoLabel, poolLogo, poolLogoDefault } from './pool-logo.ts';

describe('league logos', () => {
  it('gives Premier League leagues the trophy on dark purple, and others the plain trophy', () => {
    expect(poolLogoDefault('premier-league')).toBe('premier-league');
    expect(poolLogoDefault('la-liga')).toBe('plain');
  });

  it('names the default after the competition only for the Premier League', () => {
    expect(defaultLogoLabel('premier-league', 'Premier League')).toBe(
      'Premier League trophy (default)',
    );
    expect(defaultLogoLabel('la-liga', 'La Liga')).toBe('Trophy (default)');
  });

  it("uses the uploaded picture's versioned address when the league has one", () => {
    expect(
      poolLogo({ poolId: 'p1', competitionSlug: 'premier-league', logoVersion: '42' }),
    ).toEqual({ fallback: 'premier-league', src: '/leagues/p1/logo?v=42' });
    expect(
      poolLogo({ poolId: 'p1', competitionSlug: 'premier-league', logoVersion: null }),
    ).toEqual({ fallback: 'premier-league' });
  });

  it('adds the invite code for someone who is not in the league yet', () => {
    expect(
      poolLogo({ poolId: 'p1', competitionSlug: 'serie-a', logoVersion: '42' }, 'ab c'),
    ).toEqual({ fallback: 'plain', src: '/leagues/p1/logo?v=42&invite=ab%20c' });
  });
});
