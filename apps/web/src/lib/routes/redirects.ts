/**
 * Pools are called leagues now, so their pages moved from /pools to /leagues. Old links, deep
 * ones included, still work and move people to the new address for good.
 */
export const redirects = [
  { source: '/pools', destination: '/leagues', permanent: true },
  { source: '/pools/:path*', destination: '/leagues/:path*', permanent: true },
] as const;
