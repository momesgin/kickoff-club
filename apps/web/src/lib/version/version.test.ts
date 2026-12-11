import { describe, expect, it } from 'vitest';

import { formatVersion } from './version.ts';

describe('formatVersion', () => {
  it('shows the release and the short commit', () => {
    expect(
      formatVersion({ version: '0.5.0', commit: '1c00673a9e2f4b7d8c1e0f3a2b4c6d8e9f0a1b2c' }),
    ).toBe('v0.5.0 · 1c00673');
  });

  it('shows only the release when the commit is unknown', () => {
    expect(formatVersion({ version: '0.5.0', commit: undefined })).toBe('v0.5.0');
  });
});
