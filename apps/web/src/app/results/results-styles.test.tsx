import { readFileSync } from 'node:fs';
import path from 'node:path';

import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import styles from './results.module.css';
import { ResultsMatches } from './ResultsMatches.tsx';

import type { ReactNode } from 'react';

const css = readFileSync(path.join(import.meta.dirname, 'results.module.css'), 'utf8');

/** The rules for wide screens, with the class names the page has in tests. */
const wideCss = (css.split('@media (width >= 48rem) {')[1] ?? '')
  .replace(/\}\s*$/, '')
  .replaceAll(/\.([a-zA-Z]+)/g, (_, name: string) => `.${styles[name] ?? name}`);

/** What the last rule for an element sets. jsdom doesn't compute lengths made of variables. */
const declared = (element: Element, property: string) =>
  [...document.styleSheets]
    .flatMap((sheet) => [...sheet.cssRules])
    .filter((rule) => rule instanceof CSSStyleRule)
    .filter((rule) => element.matches(rule.selectorText))
    .map((rule) => rule.style.getPropertyValue(property).trim())
    .findLast((value) => value !== '');

/** Space from the top of the left column to its first match card, as the page's rules read it. */
const firstCard = (side: 'leagues' | 'stats', above?: ReactNode) => {
  const { container } = render(
    <div className={styles.columns}>
      <div className={styles[side]} />
      <div className={styles.results}>
        {above}
        <ResultsMatches groups={[{ label: 'Sat 26 Dec · 05:30', cards: [] }]} />
      </div>
    </div>,
  );
  const columns = container.firstElementChild;
  const panel = columns?.firstElementChild;
  if (!columns || !panel) throw new Error('Not on the page');
  expect(declared(panel, 'margin-block-start')).toBe('var(--first-card, 0)');
  return declared(columns, '--first-card');
};

// jsdom has no layout, so this checks which of the rules the page gets.
describe('Results on wide screens (#683)', () => {
  beforeEach(() => {
    const style = document.createElement('style');
    style.textContent = wideCss;
    document.head.append(style);
  });
  afterEach(() => {
    cleanup();
    document.head.replaceChildren();
  });

  it('starts the right column under one date line, on Results and in a league', () => {
    expect(firstCard('leagues')).toMatch(/^calc\(/);
    cleanup();
    expect(firstCard('stats')).toMatch(/^calc\(/);
  });

  it('starts it lower when "Your picks" comes above the date', () => {
    const title = <h2 className={styles.overline}>Your picks</h2>;
    expect(firstCard('leagues', title)).toMatch(/^calc\(2 \*/);
  });

  it('keeps it level with a notice above the matches', () => {
    expect(firstCard('stats', <p>Picks are sealed until kickoff.</p>)).toBeUndefined();
  });
});
