import type { PoolLogoDefault } from '@kickoff/ui';

/** The competition whose pools get the trophy on dark purple by default. */
const PREMIER_LEAGUE = 'premier-league';

/** Which default logo a competition's pools show until the admin uploads a picture. */
export const poolLogoDefault = (competitionSlug: string): PoolLogoDefault =>
  competitionSlug === PREMIER_LEAGUE ? 'premier-league' : 'plain';

/** What the logo field calls the default: "Premier League trophy (default)". */
export const defaultLogoLabel = (competitionSlug: string, competitionName: string): string =>
  competitionSlug === PREMIER_LEAGUE ? `${competitionName} trophy (default)` : 'Trophy (default)';

/** Where a pool's uploaded logo is served. The version changes with the logo, so it caches. */
export const poolLogoUrl = (poolId: string, version: string): string =>
  `/pools/${poolId}/logo?v=${version}`;

/** What a pool's logo shows: its competition's default, and its uploaded picture if it has one. */
export interface PoolLogoView {
  readonly fallback: PoolLogoDefault;
  readonly src?: string;
}

/** A pool's logo: its uploaded picture when it has one, and its competition's default always. */
export const poolLogo = ({
  poolId,
  competitionSlug,
  logoVersion,
}: {
  readonly poolId: string;
  readonly competitionSlug: string;
  readonly logoVersion: string | null;
}): PoolLogoView => ({
  fallback: poolLogoDefault(competitionSlug),
  ...(logoVersion !== null && { src: poolLogoUrl(poolId, logoVersion) }),
});
