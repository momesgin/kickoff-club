import { describe, expect, it } from 'vitest';

import { cssVar } from './token-names.ts';

describe('cssVar', () => {
  it('turns a camelCase token name into its CSS variable', () => {
    expect(cssVar('color', 'bgPage')).toBe('--color-bg-page');
    expect(cssVar('color', 'textOnHeaderMuted')).toBe('--color-text-on-header-muted');
  });

  it('leaves a one-word name as it is', () => {
    expect(cssVar('color', 'accent')).toBe('--color-accent');
  });
});
