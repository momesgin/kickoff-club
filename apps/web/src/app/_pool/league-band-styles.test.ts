// @vitest-environment node
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

const read = (file: string) => readFileSync(path.join(import.meta.dirname, file), 'utf8');
const band = read('league-band.module.css');
const manage = read('../leagues/[poolId]/manage/manage.module.css');

/** What the wide-screen rule with exactly this selector sets, or '' when there is none. */
const rule = (css: string, selector: string) =>
  css.split(`\n  ${selector} {\n`)[1]?.split('}')[0] ?? '';

// jsdom has no layout, so this checks the rules themselves.
describe('The top of a league’s pages on wide screens', () => {
  it('starts at the same place on Manage as on Table and Picks', () => {
    expect(rule(band, '.wide')).toContain('max-width: 62.5rem;');
    expect(rule(band, '.inner')).toContain('padding: var(--space-24) var(--space-24) 0;');
    expect(rule(band, '.tabs')).toContain('padding: var(--space-16) var(--space-24) 0;');

    expect(rule(band, '.narrow.manage')).toContain('max-width: 62.5rem;');
    expect(rule(band, '.narrow.manage')).toContain('padding-inline: var(--space-24);');
  });

  it('lines up with the menu under it on Manage', () => {
    expect(rule(manage, '.body')).toContain('max-width: 62.5rem;');
    expect(rule(manage, '.body')).toContain('padding-inline: var(--space-24);');
  });
});
