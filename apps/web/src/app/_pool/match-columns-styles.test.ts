// @vitest-environment node
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

/** The rules a stylesheet has from 64rem. */
const wide = (file: string) =>
  readFileSync(path.join(import.meta.dirname, file), 'utf8')
    .split('@media (width >= 64rem) {')[1]
    ?.split('\n}\n')[0] ?? '';

const picks = wide('../picks/picks.module.css');
const results = wide('../results/results.module.css');

/** What the rule with exactly this selector sets for a property. */
const value = (css: string, selector: string, property: string) =>
  css
    .split(`\n  ${selector} {\n`)[1]
    ?.split('\n  }')[0]
    ?.split(`    ${property}: `)[1]
    ?.split(';')[0];

// jsdom has no layout, so this checks the rules themselves.
describe('My picks and Results on wide screens', () => {
  it('have the same page width', () => {
    const width = value(picks, '.main:has(.form)', 'max-width');
    expect(width).toBe('66.25rem');
    expect(value(results, '.ownPicks .columns', 'max-width')).toBe(width);
    expect(value(results, '.ownPicks .roundSwitcher', 'max-width')).toBe(width);
  });

  it('have the same two columns', () => {
    const columns = value(picks, '.form', 'grid-template-columns');
    expect(columns).toBe('minmax(0, 38fr) minmax(0, 22.75fr)');
    expect(value(results, '.ownPicks .columns', 'grid-template-columns')).toBe(columns);
  });
});
