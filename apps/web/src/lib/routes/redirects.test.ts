/** @vitest-environment node */
import { describe, expect, it } from 'vitest';

import { redirects } from './redirects.ts';

describe('redirects', () => {
  it('moves old addresses for good: /pools (#447) and /profile/apps (#739)', () => {
    expect(redirects).toEqual([
      { source: '/pools', destination: '/leagues', permanent: true },
      { source: '/pools/:path*', destination: '/leagues/:path*', permanent: true },
      {
        source: '/profile/apps',
        destination: '/profile?open=connected-apps#connected-apps',
        permanent: true,
      },
    ]);
  });
});
