import type { PoolLogoDefault } from '@kickoff/ui';

/** Competitions whose pools have a default logo of their own, by the competition's slug. */
const DEFAULTS: Readonly<Record<string, { logo: PoolLogoDefault; mark: string }>> = {
  // The trophy on dark purple.
  'premier-league': { logo: 'premier-league', mark: 'trophy' },
  // A star on dark navy.
  'champions-league': { logo: 'champions-league', mark: 'star' },
};

/** Which default logo a competition's pools show until the admin uploads a picture. */
export const poolLogoDefault = (competitionSlug: string): PoolLogoDefault =>
  DEFAULTS[competitionSlug]?.logo ?? 'plain';

/** What the logo field calls the default: "Premier League trophy (default)". */
export const defaultLogoLabel = (competitionSlug: string, competitionName: string): string => {
  const own = DEFAULTS[competitionSlug];
  return own === undefined ? 'Trophy (default)' : `${competitionName} ${own.mark} (default)`;
};

/**
 * Where a pool's uploaded logo is served. The version changes with the logo, so it caches. Someone
 * who isn't in the pool yet sees it through the pool's invite code.
 */
export const poolLogoUrl = (poolId: string, version: string, inviteCode?: string): string =>
  inviteCode === undefined
    ? `/pools/${poolId}/logo?v=${version}`
    : `/pools/${poolId}/logo?v=${version}&invite=${encodeURIComponent(inviteCode)}`;

/** What a pool's logo shows: its competition's default, and its uploaded picture if it has one. */
export interface PoolLogoView {
  readonly fallback: PoolLogoDefault;
  readonly src?: string;
}

/** A pool's logo: its uploaded picture when it has one, and its competition's default always. */
export const poolLogo = (
  {
    poolId,
    competitionSlug,
    logoVersion,
  }: {
    readonly poolId: string;
    readonly competitionSlug: string;
    readonly logoVersion: string | null;
  },
  inviteCode?: string,
): PoolLogoView => ({
  fallback: poolLogoDefault(competitionSlug),
  ...(logoVersion !== null && { src: poolLogoUrl(poolId, logoVersion, inviteCode) }),
});
