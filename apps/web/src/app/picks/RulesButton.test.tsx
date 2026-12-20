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
  { label: 'Correct pick', value: '1 point' },
  { label: 'You pick', value: 'Home or away' },
];

describe('RulesButton', () => {
  it('opens the league’s scoring rules (#261)', () => {
    render(<RulesButton leagues={[{ poolName: 'Sunday Picks', rules }]} />);
    const button = screen.getByRole('button', { name: 'Scoring rules' });
    expect(button.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(button);

    expect(button.getAttribute('aria-expanded')).toBe('true');
    const sheet = within(screen.getByRole('dialog', { name: 'Scoring rules' }));
    expect(sheet.getByText('Sunday Picks')).toBeTruthy();
    expect(sheet.getByText('Correct pick').nextElementSibling?.textContent).toBe('1 point');
    expect(sheet.getByText('You pick').nextElementSibling?.textContent).toBe('Home or away');
  });

  it('shows each league’s rules under its name when the picks count in several (#446)', () => {
    render(
      <RulesButton
        leagues={[
          { poolName: 'Sunday Picks', rules },
          { poolName: 'Office', rules: [{ label: 'Correct pick', value: '3 points' }] },
        ]}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Scoring rules' }));

    const sheet = within(screen.getByRole('dialog', { name: 'Scoring rules' }));
    const office = sheet.getByRole('heading', { name: 'Office' }).parentElement;
    expect(office?.textContent).toContain('3 points');
    expect(sheet.getByRole('heading', { name: 'Sunday Picks' })).toBeTruthy();
  });

  it('can say that the tap and the score are separate (#468)', () => {
    render(
      <RulesButton
        leagues={[{ poolName: 'EPL', rules }]}
        note="Your tap and your score are separate. Changing one never changes the other."
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Scoring rules' }));

    const sheet = within(screen.getByRole('dialog', { name: 'Scoring rules' }));
    expect(sheet.getByText(/Your tap and your score are separate/)).toBeTruthy();
  });

  it('ends with how picks are kept private (#407)', () => {
    render(<RulesButton leagues={[{ poolName: 'Sunday Picks', rules }]} />);

    fireEvent.click(screen.getByRole('button', { name: 'Scoring rules' }));

    const sheet = within(screen.getByRole('dialog', { name: 'Scoring rules' }));
    expect(sheet.getByText(/encrypted on this device before they’re sent/)).toBeTruthy();
  });
});
