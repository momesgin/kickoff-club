import { MAX_TEAM_LOGO_BYTES } from '@kickoff/db';

import type { TeamLogoType } from '@kickoff/db';

/** Where a pool's logo for a team is served. The version changes with the logo, so it caches. */
export const teamLogoUrl = (poolId: string, teamId: string, version: string): string =>
  `/leagues/${poolId}/logos/${teamId}?v=${version}`;

/** Where a team's own logo is served (#511). The version changes with the logo, so it caches. */
export const ownLogoUrl = (teamId: string, version: string): string =>
  `/teams/${teamId}/logo?v=${version}`;

/**
 * Adds each team's logo to a list of matches, so the shirts become logos on the picks and results
 * screens. The pool's own logo for a team comes first (#211), then the team's own logo (#511);
 * a team with neither keeps its shirt.
 */
export const withTeamLogos = <
  Team extends { readonly id: string },
  Match extends { readonly home: Team; readonly away: Team },
>(
  matches: readonly Match[],
  poolId: string,
  versions: ReadonlyMap<string, string>,
  own: ReadonlyMap<string, string> = new Map(),
): Match[] => {
  if (versions.size === 0 && own.size === 0) return [...matches];
  const add = (team: Team): Team => {
    const version = versions.get(team.id);
    if (version !== undefined) return { ...team, logo: teamLogoUrl(poolId, team.id, version) };
    const ownVersion = own.get(team.id);
    if (ownVersion !== undefined) return { ...team, logo: ownLogoUrl(team.id, ownVersion) };
    return team;
  };
  return matches.map((match) => ({ ...match, home: add(match.home), away: add(match.away) }));
};

/**
 * What kind of image the bytes really are, from their first bytes: only PNG and WebP are kept.
 * The browser makes them, but a server action is public, so the server checks again.
 */
export const sniffLogoType = (bytes: Uint8Array): TeamLogoType | null => {
  const starts = (signature: readonly number[], at = 0) =>
    signature.every((byte, i) => bytes[at + i] === byte);
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  // "RIFF" .... "WEBP"
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) return 'image/webp';
  return null;
};

/** Whether the bytes are a logo we keep: a PNG or WebP, and small. */
export const checkLogoBytes = (bytes: Uint8Array): TeamLogoType | null =>
  bytes.length > 0 && bytes.length <= MAX_TEAM_LOGO_BYTES ? sniffLogoType(bytes) : null;
