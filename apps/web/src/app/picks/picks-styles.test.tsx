import { readFileSync } from 'node:fs';
import path from 'node:path';

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import styles from './picks.module.css';
import { PicksForm } from './PicksForm.tsx';

vi.mock('./actions.ts', () => ({ submitSealedPicks: vi.fn(), clearSealedPicks: vi.fn() }));

const css = readFileSync(path.join(import.meta.dirname, 'picks.module.css'), 'utf8');

/** The rules for wide screens, with the class names the page has in tests. */
const wideCss = (css.split('@media (width >= 64rem) {')[1] ?? '')
  .replace(/\}\s*$/, '')
  .replaceAll(/\.([a-zA-Z]+)/g, (_, name: string) => `.${styles[name] ?? name}`);

const renderForm = (locked: boolean) =>
  render(
    <PicksForm
      userId="user-1"
      membershipId="membership-1"
      roundId="round-1"
      title="Matchweek 15"
      locksAt="Sat 13 Dec, 12:30"
      renderedAt="2026-12-12T10:00:00.000Z"
      deadline="2026-12-13T12:30:00.000Z"
      locked={locked}
      tapLeagueNames={[]}
      scoreLeagueNames={['EPL']}
      groups={[]}
      heldTapMatchIds={[]}
      heldScoreMatchIds={[]}
      revealed={{}}
    />,
  );

/** Where the wide rules put an element in the grid. */
const cell = (element: Element | null) => {
  if (element === null) throw new Error('Not on the page');
  const style = getComputedStyle(element);
  return {
    row: style.getPropertyValue('grid-row'),
    column: style.getPropertyValue('grid-column'),
  };
};
/** What the last rule for an element sets. jsdom doesn't compute lengths made of variables. */
const declared = (element: Element, property: string) =>
  [...document.styleSheets]
    .flatMap((sheet) => [...sheet.cssRules])
    .filter((rule) => rule instanceof CSSStyleRule)
    .filter((rule) => element.matches(rule.selectorText))
    .map((rule) => rule.style.getPropertyValue(property).trim())
    .findLast((value) => value !== '');
const part = (name: string) => document.querySelector(`.${styles[name] ?? name}`);

const sideMargin = () => {
  const side = part('side');
  if (side === null) throw new Error('Not on the page');
  return declared(side, 'margin-block-start');
};

// jsdom has no layout, so this checks the grid cell each part gets from the rules.
describe('My picks on wide screens', () => {
  beforeEach(() => {
    const style = document.createElement('style');
    style.textContent = wideCss;
    document.head.append(style);
  });
  afterEach(() => {
    cleanup();
    document.head.replaceChildren();
  });

  it('puts the deadline above the tracker in the side panel, not behind it (#651)', () => {
    renderForm(false);

    expect(cell(screen.getByRole('region', { name: 'Matchweek 15 deadline' }))).toEqual({
      row: '1',
      column: '2',
    });
    expect(cell(part('side'))).toEqual({ row: '2', column: '2' });
    expect(cell(part('column'))).toEqual({ row: '1 / span 2', column: '1' });
  });

  it('moves the tracker to the top of the side panel once picks lock', () => {
    renderForm(true);

    expect(cell(part('side'))).toEqual({ row: '1', column: '2' });
    expect(cell(part('column'))).toEqual({ row: '1', column: '1' });
  });

  it('starts the side panel level with the first card, under the date line (#683)', () => {
    renderForm(false);
    const deadline = screen.getByRole('region', { name: 'Matchweek 15 deadline' });
    expect(declared(deadline, 'margin-block-start')).toBe('var(--first-card)');
    // The tracker sits right under the deadline card, so it needs no space of its own.
    expect(sideMargin()).toBe('0px');
    cleanup();

    renderForm(true);
    expect(sideMargin()).toBe('var(--first-card)');
  });
});
