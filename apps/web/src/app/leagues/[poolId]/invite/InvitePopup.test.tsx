import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { InvitePopup } from './InvitePopup.tsx';

import type { Route } from 'next';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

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

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
});

const show = ({ wide = true, startOpen = false } = {}) => {
  vi.stubGlobal('matchMedia', () => ({ matches: wide }));
  render(
    <InvitePopup href={'/leagues/p/invite' as Route} startOpen={startOpen}>
      <p>The link</p>
    </InvitePopup>,
  );
  return {
    link: screen.getByRole('link', { name: 'Add players' }),
    dialog: screen.getByRole('dialog', { hidden: true }),
  };
};
// jsdom can't follow links, so a click the app leaves alone stops at the window.
const click = (element: HTMLElement, init?: object) => {
  let left = false;
  window.addEventListener(
    'click',
    (event) => {
      left = !event.defaultPrevented;
      event.preventDefault();
    },
    { once: true },
  );
  fireEvent.click(element, init);
  return left;
};

describe('Add players', () => {
  it('opens a popup on a wide screen, and the cross closes it (#708)', () => {
    const { link, dialog } = show();
    expect(dialog.hasAttribute('open')).toBe(false);
    expect(click(link)).toBe(false);
    expect(dialog.hasAttribute('open')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(dialog.hasAttribute('open')).toBe(false);
  });

  it('opens the page for a new tab, also on a wide screen', () => {
    const { link, dialog } = show();
    click(link, { metaKey: true });
    expect(dialog.hasAttribute('open')).toBe(false);
  });

  it('goes to the Invite players page on a phone', () => {
    const { link, dialog } = show({ wide: false });
    expect(link.getAttribute('href')).toBe('/leagues/p/invite');
    click(link);
    expect(dialog.hasAttribute('open')).toBe(false);
  });

  it('starts open from a link to it, and a reload after closing doesn’t open it again', () => {
    window.history.replaceState(null, '', '/leagues/p/manage/members?invite=1');
    const { dialog } = show({ startOpen: true });
    expect(dialog.hasAttribute('open')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(window.location.search).toBe('');
  });
});
