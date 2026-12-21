import { describe, expect, it } from 'vitest';

import {
  checkLogoBytes,
  ownLogoUrl,
  sniffLogoType,
  teamLogoUrl,
  withTeamLogos,
} from './team-logos.ts';

const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50, 0]);
const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>');

describe('sniffLogoType', () => {
  it('knows PNG and WebP by their first bytes and nothing else', () => {
    expect(sniffLogoType(png)).toBe('image/png');
    expect(sniffLogoType(webp)).toBe('image/webp');
    expect(sniffLogoType(svg)).toBeNull();
    expect(sniffLogoType(new Uint8Array())).toBeNull();
  });

  it('refuses empty or too big files', () => {
    expect(checkLogoBytes(png)).toBe('image/png');
    const big = new Uint8Array(64 * 1024 + 1);
    big.set(png);
    expect(checkLogoBytes(big)).toBeNull();
  });
});

describe('withTeamLogos', () => {
  const team = (id: string) => ({ id, shortName: id, mainColour: '#000000' });
  const matches = [{ id: 'm1', home: team('ars'), away: team('che') }];

  it('adds a versioned logo address to the teams that have one', () => {
    const [match] = withTeamLogos(matches, 'pool', new Map([['che', '42']]));
    expect(match?.home).toEqual(team('ars'));
    expect(match?.away).toEqual({ ...team('che'), logo: '/leagues/pool/logos/che?v=42' });
    expect(teamLogoUrl('p', 't', '1')).toBe('/leagues/p/logos/t?v=1');
  });

  it('leaves the matches alone when the league and the teams have no logos', () => {
    expect(withTeamLogos(matches, 'pool', new Map())).toEqual(matches);
    expect(withTeamLogos(matches, 'pool', new Map(), new Map())).toEqual(matches);
  });

  it("uses a team's own logo when the league has none for it", () => {
    const [match] = withTeamLogos(matches, 'pool', new Map(), new Map([['ars', '7']]));
    expect(match?.home).toEqual({ ...team('ars'), logo: '/teams/ars/logo?v=7' });
    expect(match?.away).toEqual(team('che'));
    expect(ownLogoUrl('t', '1')).toBe('/teams/t/logo?v=1');
  });

  it("puts the league's own logo before the team's own logo", () => {
    const [match] = withTeamLogos(
      matches,
      'pool',
      new Map([['ars', '42']]),
      new Map([
        ['ars', '7'],
        ['che', '8'],
      ]),
    );
    expect(match?.home).toEqual({ ...team('ars'), logo: '/leagues/pool/logos/ars?v=42' });
    expect(match?.away).toEqual({ ...team('che'), logo: '/teams/che/logo?v=8' });
  });
});
