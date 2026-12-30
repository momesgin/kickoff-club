// @vitest-environment node
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

const css = readFileSync(path.join(import.meta.dirname, 'pools.module.css'), 'utf8');

/** What the rule with exactly this selector sets, or '' when there is no such rule. */
const rule = (selector: string) => css.split(`\n  ${selector} {\n`)[1]?.split('}')[0] ?? '';

// jsdom has no layout, so this checks the rules themselves.
describe('Leagues header with the invite form open', () => {
  it('keeps Create a league at its own height, beside the field', () => {
    expect(rule('.bandActions:has(.joinForm)')).toContain('align-items: flex-start;');
    expect(rule('.bandActions .joinForm + *')).toContain('margin-block-start:');
  });

  it('keeps the title and its line together at the top', () => {
    const header = rule('.bandInner:has(.bandActions .joinForm)');
    expect(header).toContain('grid-template-rows: auto 1fr;');
    expect(header).toContain('align-items: start;');
  });
});

describe('Leagues on phones, with leagues', () => {
  it('shows Create, Join and Find in the header only, not at the foot or above the list', () => {
    expect(rule('.main > .actionsBelow')).toContain('display: none;');
    expect(rule('.main.withPools .search')).toContain('display: none;');
  });
});
