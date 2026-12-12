import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';

import { LiveInfoButton } from './LiveInfoButton.tsx';

// jsdom has <dialog> but not showModal/close; these only toggle `open`.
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

describe('LiveInfoButton', () => {
  it('explains where live scores come from (#269)', () => {
    render(<LiveInfoButton />);
    const button = screen.getByRole('button', { name: 'About live scores' });
    expect(button.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(button);

    expect(button.getAttribute('aria-expanded')).toBe('true');
    const sheet = within(screen.getByRole('dialog', { name: 'About live scores' }));
    expect(sheet.getByText(/can be a few minutes behind the game/)).toBeTruthy();
    expect(sheet.getAllByRole('listitem')).toHaveLength(4);
  });
});
