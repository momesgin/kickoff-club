// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { initialName } from './session.ts';

describe('initialName', () => {
  it('uses the name from Google', () => {
    expect(initialName('Michael Maunder', 'mm@example.com')).toBe('Michael Maunder');
  });

  it('falls back to the part of the email before the @', () => {
    expect(initialName('', 'kaveh@example.com')).toBe('kaveh');
    expect(initialName(undefined, 'amir.d@example.com')).toBe('amir.d');
    expect(initialName('   ', 'ali@example.com')).toBe('ali');
  });

  it('cuts long names to 30 characters', () => {
    expect(initialName('A'.repeat(40), 'x@example.com')).toHaveLength(30);
  });

  it('never returns an empty name', () => {
    expect(initialName('', '@example.com')).toBe('Player');
  });
});
