/** @vitest-environment node */
import { describe, expect, it } from 'vitest';

import { redirects } from './redirects.ts';

describe('redirects', () => {
  it('moves /pools and every address under it to /leagues for good (#447)', () => {
    expect(redirects).toEqual([
      { source: '/pools', destination: '/leagues', permanent: true },
      { source: '/pools/:path*', destination: '/leagues/:path*', permanent: true },
    ]);
  });
});
