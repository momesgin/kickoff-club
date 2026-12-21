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
  it('opens the scoring rule (#261)', () => {
    render(<RulesButton rules={rules} notes={[]} countsIn="Your picks count in EPL." />);
    const button = screen.getByRole('button', { name: 'Scoring rules' });
    expect(button.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(button);

    expect(button.getAttribute('aria-expanded')).toBe('true');
    const sheet = within(screen.getByRole('dialog', { name: 'Scoring rules' }));
    expect(sheet.getByText('Exact score').nextElementSibling?.textContent).toBe('3 points');
    expect(sheet.getByText('Right result').nextElementSibling?.textContent).toBe('1 point');
  });

  it('lists the rule once, with a note for a home or away league and no league headings (#491)', () => {
    render(
      <RulesButton
        rules={rules}
        notes={['Brothers reads Home or Away from your score.']}
        countsIn="Your picks count in Brothers and EPL."
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Scoring rules' }));

    const sheet = within(screen.getByRole('dialog', { name: 'Scoring rules' }));
    expect(sheet.getAllByText('Exact score')).toHaveLength(1);
    expect(sheet.getByText('Brothers reads Home or Away from your score.')).toBeTruthy();
    expect(sheet.queryByRole('heading', { name: 'Brothers' })).toBeNull();
  });

  it('says which leagues the picks count in under the title (#489)', () => {
    render(
      <RulesButton rules={rules} notes={[]} countsIn="Your picks count in Brothers and EPL." />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Scoring rules' }));

    const sheet = screen.getByRole('dialog', { name: 'Scoring rules' });
    expect(sheet.getAttribute('aria-describedby')).toBeTruthy();
    expect(within(sheet).getByText('Your picks count in Brothers and EPL.')).toBeTruthy();
  });

  it('puts how picks are kept private above the title, Kickoff Club included (#407, #546)', () => {
    render(<RulesButton rules={rules} notes={[]} countsIn="Your picks count in EPL." />);

    fireEvent.click(screen.getByRole('button', { name: 'Scoring rules' }));

    const sheet = within(screen.getByRole('dialog', { name: 'Scoring rules' }));
    const privacy = sheet.getByText(/encrypted on this device before they’re sent/);
    expect(privacy.textContent).toContain('not the league admin and not Kickoff Club itself');
    expect(privacy.textContent).not.toMatch(/kickoff\b/u);
    expect(
      privacy.compareDocumentPosition(sheet.getByRole('heading', { name: 'Scoring rules' })) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      privacy.compareDocumentPosition(sheet.getByText('Exact score')) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });
});
