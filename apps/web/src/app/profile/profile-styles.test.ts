// @vitest-environment node
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

const css = readFileSync(path.join(import.meta.dirname, 'profile.module.css'), 'utf8');
const [phone = '', wide = ''] = css.split('@media (width >= 48rem) {');

/** What the rule with exactly this selector sets, or '' when there is no such rule. */
const rule = (rules: string, selector: string) =>
  new RegExp(`^ *${selector.replaceAll('.', String.raw`\.`)} \\{\\n([^}]*)\\}`, 'm').exec(
    rules,
  )?.[1] ?? '';

// jsdom has no layout, so this checks the rules themselves.
describe('Profile on wide screens', () => {
  it('starts the side column level with the first card, under its title (#740)', () => {
    expect(rule(wide, '.side.wideOnly')).toContain(
      'margin-block-start: calc(var(--font-size-11) * 1.3 + var(--space-8));',
    );
    // The margin is the title's line and the section's gap, so these have to stay the same.
    expect(rule(phone, '.sectionTitle')).toContain('font: var(--text-overline);');
    expect(rule(phone, '.section')).toContain('gap: var(--space-8);');
  });

  it('leaves phones as they are', () => {
    expect(rule(phone, '.wideOnly')).toContain('display: none;');
    expect(phone).not.toContain('--font-size-11');
  });
});
