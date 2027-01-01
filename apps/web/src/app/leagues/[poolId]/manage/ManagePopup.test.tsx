import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { ManagePopup } from './ManagePopup.tsx';

import type { Route } from 'next';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

// jsdom has <dialog> but not showModal; this only sets `open`.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  push.mockReset();
});

const show = (wide: boolean) => {
  vi.stubGlobal('matchMedia', () => ({
    matches: wide,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  render(
    <ManagePopup closeHref={'/leagues/p/table' as Route} labelledBy="title">
      <h2 id="title">Manage</h2>
      <button type="button">Save</button>
    </ManagePopup>,
  );
};

describe('ManagePopup', () => {
  it('is a plain part of the page below 68.75rem, where Manage is its own page', () => {
    show(false);
    expect(screen.queryByRole('dialog', { hidden: true })).toBeNull();
    expect(screen.getByRole('button', { name: 'Save' })).toBeTruthy();
  });

  it('opens as a dialog named by its heading from 68.75rem (#723)', () => {
    show(true);
    const dialog = screen.getByRole('dialog', { name: 'Manage' });
    expect(dialog.hasAttribute('open')).toBe(true);
  });

  it('goes back to the league’s table on Escape or a click outside the panel', () => {
    show(true);
    const dialog = screen.getByRole('dialog', { name: 'Manage' });
    const cancel = new Event('cancel', { cancelable: true });
    dialog.dispatchEvent(cancel);
    expect(cancel.defaultPrevented).toBe(true);
    expect(push).toHaveBeenLastCalledWith('/leagues/p/table');

    push.mockReset();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(push).not.toHaveBeenCalled();
    fireEvent.click(dialog);
    expect(push).toHaveBeenCalledWith('/leagues/p/table');
  });
});
