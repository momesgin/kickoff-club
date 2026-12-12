import { describe, expect, it } from 'vitest';

import { defaultLogoLabel, poolLogo, poolLogoDefault } from './pool-logo.ts';

describe('pool logos', () => {
  it('gives Premier League and Champions League pools their own default, others the plain trophy', () => {
    expect(poolLogoDefault('premier-league')).toBe('premier-league');
    expect(poolLogoDefault('champions-league')).toBe('champions-league');
    expect(poolLogoDefault('la-liga')).toBe('plain');
  });

  it('names the default after the competition when it has its own', () => {
    expect(defaultLogoLabel('premier-league', 'Premier League')).toBe(
      'Premier League trophy (default)',
    );
    expect(defaultLogoLabel('champions-league', 'Champions League')).toBe(
      'Champions League star (default)',
    );
    expect(defaultLogoLabel('la-liga', 'La Liga')).toBe('Trophy (default)');
  });

  it("uses the uploaded picture's versioned address when the pool has one", () => {
    expect(
      poolLogo({ poolId: 'p1', competitionSlug: 'premier-league', logoVersion: '42' }),
    ).toEqual({ fallback: 'premier-league', src: '/pools/p1/logo?v=42' });
    expect(
      poolLogo({ poolId: 'p1', competitionSlug: 'premier-league', logoVersion: null }),
    ).toEqual({ fallback: 'premier-league' });
  });

  it('adds the invite code for someone who is not in the pool yet', () => {
    expect(
      poolLogo({ poolId: 'p1', competitionSlug: 'serie-a', logoVersion: '42' }, 'ab c'),
    ).toEqual({ fallback: 'plain', src: '/pools/p1/logo?v=42&invite=ab%20c' });
  });
});
