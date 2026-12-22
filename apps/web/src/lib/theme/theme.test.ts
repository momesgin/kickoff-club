// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { isTheme, parseTheme, themeAttribute } from './theme.ts';

describe('parseTheme', () => {
  it('reads a saved choice', () => {
    expect(parseTheme('light')).toBe('light');
    expect(parseTheme('dark')).toBe('dark');
    expect(parseTheme('system')).toBe('system');
  });

  it('falls back to dark for a missing or tampered cookie', () => {
    expect(parseTheme(undefined)).toBe('dark');
    expect(parseTheme('purple')).toBe('dark');
    expect(parseTheme('')).toBe('dark');
  });
});

describe('themeAttribute', () => {
  it('sets data-theme only for an explicit choice', () => {
    expect(themeAttribute('light')).toBe('light');
    expect(themeAttribute('dark')).toBe('dark');
    expect(themeAttribute('system')).toBeUndefined();
  });
});

describe('isTheme', () => {
  it('rejects anything that is not one of the three themes', () => {
    expect(isTheme('system')).toBe(true);
    expect(isTheme(null)).toBe(false);
    expect(isTheme(1)).toBe(false);
  });
});
