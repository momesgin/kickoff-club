import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { CompareLink, ComparePopup } from './ComparePopup.tsx';

import type { CompareView } from '../../../../../lib/compare/view.ts';

const { compareAction } = vi.hoisted(() => ({ compareAction: vi.fn() }));
vi.mock('./actions.ts', () => ({ compareAction }));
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

beforeEach(() => {
  compareAction.mockReset();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const withPicks = (theirName: string): CompareView => ({
  theirName,
  roundLabel: 'Matchweek',
  shared: {
    yourName: 'Mo',
    finished: 7,
    totals: { won: { you: 4, them: 2 }, drawn: 1, stats: [{ label: 'Points', you: 48, them: 44 }] },
    latest: 26,
    duels: [],
  },
});

const show = ({ wide = true } = {}) => {
  vi.stubGlobal('matchMedia', () => ({ matches: wide }));
  render(
    <ComparePopup poolId="p">
      <CompareLink href="/leagues/p/compare/jonas-id">Jonas</CompareLink>
      <CompareLink href="/leagues/p/compare/sam-id">Sam</CompareLink>
    </ComparePopup>,
  );
};
const click = (name: string) => {
  // jsdom can't follow links, so a click the app leaves alone stops at the window.
  window.addEventListener(
    'click',
    (event) => {
      event.preventDefault();
    },
    { once: true },
  );
  fireEvent.click(screen.getByRole('link', { name }));
};

describe('A name in the table', () => {
  it('opens the comparison as a popup on a wide screen (#709)', async () => {
    compareAction.mockResolvedValue(withPicks('Jonas'));
    show();
    click('Jonas');
    const popup = within(screen.getByRole('dialog', { name: 'You and Jonas' }));
    expect(popup.getByRole('status').textContent).toBe('Loading…');
    expect(await popup.findByText('4 – 2')).toBeTruthy();
    expect(compareAction).toHaveBeenCalledWith('p', 'jonas-id');
    expect(popup.getByText('From the 7 matchweeks that count for both of you.')).toBeTruthy();
    fireEvent.click(popup.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('goes to the page on a phone', () => {
    show({ wide: false });
    click('Jonas');
    expect(screen.getByRole('link', { name: 'Jonas' }).getAttribute('href')).toBe(
      '/leagues/p/compare/jonas-id',
    );
    expect(compareAction).not.toHaveBeenCalled();
  });

  it('says so before there is anything to compare', async () => {
    compareAction.mockResolvedValue({ theirName: 'Jonas', roundLabel: 'Matchweek' });
    show();
    click('Jonas');
    expect(await screen.findByText('Nothing to compare yet')).toBeTruthy();
  });

  it('can try again when it couldn’t load', async () => {
    compareAction.mockRejectedValueOnce(new Error('offline'));
    compareAction.mockResolvedValueOnce(withPicks('Jonas'));
    show();
    click('Jonas');
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('4 – 2')).toBeTruthy();
  });

  it('drops a slow answer for a player clicked before', async () => {
    let answerJonas: (view: CompareView) => void = () => undefined;
    compareAction.mockReturnValueOnce(
      new Promise<CompareView>((resolve) => {
        answerJonas = resolve;
      }),
    );
    compareAction.mockResolvedValueOnce({ theirName: 'Sam', roundLabel: 'Matchweek' });
    show();
    click('Jonas');
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    click('Sam');
    await screen.findByText('Nothing to compare yet');
    answerJonas(withPicks('Jonas'));
    await Promise.resolve();
    expect(screen.getByRole('dialog', { name: 'You and Sam' })).toBeTruthy();
    expect(screen.queryByText('4 – 2')).toBeNull();
  });
});
