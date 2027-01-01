/** Profile with the Connected apps row open and in view. The id is the row's own. */
export const connectedAppsHref = '/profile?open=connected-apps#connected-apps';

/**
 * Pages that moved. Old links still work and move people to the new address for good.
 *
 * - Pools are called leagues now, so their pages, deep ones included, are under /leagues.
 * - Connected apps opens in place on Profile. Its Activity page keeps its address.
 */
export const redirects = [
  { source: '/pools', destination: '/leagues', permanent: true },
  { source: '/pools/:path*', destination: '/leagues/:path*', permanent: true },
  { source: '/profile/apps', destination: connectedAppsHref, permanent: true },
] as const;
