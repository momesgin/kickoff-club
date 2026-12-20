import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';

import { RulesButton } from './RulesButton.tsx';

// jsdom has <dialog> but not showModal/close; these only toggle `open`. The real modal behaviour
// is covered by the Sheet stories in Chromium.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
});

afterEach(cleanup);

const rules = [
  { label: 'Exact score', value: '3 points' },
  { label: 'Right result', value: '1 point' },
];

describe('RulesButton', () => {
  it('opens the league’s scoring rules (#261)', () => {
    render(
      <RulesButton
        leagues={[{ poolName: 'Sunday Picks', rules }]}
        countsIn="Your picks count in Sunday Picks."
      />,
    );
    const button = screen.getByRole('button', { name: 'Scoring rules' });
    expect(button.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(button);

    expect(button.getAttribute('aria-expanded')).toBe('true');
    const sheet = within(screen.getByRole('dialog', { name: 'Scoring rules' }));
    expect(sheet.getByText('Exact score').nextElementSibling?.textContent).toBe('3 points');
    expect(sheet.getByText('Right result').nextElementSibling?.textContent).toBe('1 point');
  });

  it('shows each league’s rules under its name when the picks count in several (#446)', () => {
    render(
      <RulesButton
        leagues={[
          { poolName: 'Sunday Picks', rules },
          { poolName: 'Office', rules: [{ label: 'Correct pick', value: '2 points' }] },
        ]}
        countsIn="Your picks count in Office and Sunday Picks."
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Scoring rules' }));

    const sheet = within(screen.getByRole('dialog', { name: 'Scoring rules' }));
    const office = sheet.getByRole('heading', { name: 'Office' }).parentElement;
    expect(office?.textContent).toContain('2 points');
    expect(sheet.getByRole('heading', { name: 'Sunday Picks' })).toBeTruthy();
  });

  it('says which leagues the picks count in under the title (#489)', () => {
    render(
      <RulesButton
        leagues={[{ poolName: 'EPL', rules }]}
        countsIn="Your picks count in Brothers and EPL."
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Scoring rules' }));

    const sheet = screen.getByRole('dialog', { name: 'Scoring rules' });
    expect(sheet.getAttribute('aria-describedby')).toBeTruthy();
    expect(within(sheet).getByText('Your picks count in Brothers and EPL.')).toBeTruthy();
  });

  it('ends with how picks are kept private (#407)', () => {
    render(
      <RulesButton
        leagues={[{ poolName: 'Sunday Picks', rules }]}
        countsIn="Your picks count in Sunday Picks."
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Scoring rules' }));

    const sheet = within(screen.getByRole('dialog', { name: 'Scoring rules' }));
    expect(sheet.getByText(/encrypted on this device before they’re sent/)).toBeTruthy();
  });
});
