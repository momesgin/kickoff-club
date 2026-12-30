import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { runMemberAction } from './actions.ts';
import { MembersList } from './MembersList.tsx';

import type { MemberView } from '../../../../../../lib/pools/members.ts';

vi.mock('./actions.ts', () => ({
  addPlaceholderAction: vi.fn(),
  mergePlaceholderAction: vi.fn(),
  renamePlaceholderAction: vi.fn(),
  runMemberAction: vi.fn(),
  setStartingPointsAction: vi.fn(),
  setTotalPointsAction: vi.fn(),
}));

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
  vi.mocked(runMemberAction).mockReset().mockResolvedValue(true);
});
afterEach(cleanup);

const member = (name: string, more: Partial<MemberView> = {}): MemberView => ({
  membershipId: name.toLowerCase(),
  name,
  meta: 'Joined 22 Aug',
  kind: 'player',
  you: false,
  summary: 'Player · 83 pts · joined 22 Aug',
  startingPoints: 0,
  totalPoints: 83,
  countedPoints: 83,
  actions: ['total-points', 'make-co-admin', 'remove'],
  ...more,
});

const optionsOf = (name: string) => screen.getByRole('button', { name: `Options for ${name}` });
const heading = (dialog: HTMLElement, name: string) =>
  within(dialog).getByRole('heading', { name }).parentElement?.className;

describe('MembersList', () => {
  it("opens a player's options at their own button on wide screens (#681)", () => {
    render(<MembersList poolId="p" members={[member('Ali'), member('Kaveh')]} />);
    fireEvent.click(optionsOf('Kaveh'));

    const dialog = screen.getByRole('dialog', { name: 'Kaveh' });
    expect(dialog.className).toMatch(/anchored/u);
    expect(dialog.className).not.toMatch(/centred/u);
    const button = (name: string) =>
      screen.getByRole('button', { name: `Options for ${name}`, hidden: true });
    expect(button('Kaveh').style.getPropertyValue('anchor-name')).toMatch(/^--sheet-/u);
    expect(button('Ali').style.getPropertyValue('anchor-name')).toBe('');

    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('hides the name over the options on wide screens, and shows it over the next step', () => {
    render(<MembersList poolId="p" members={[member('Ali')]} />);
    fireEvent.click(optionsOf('Ali'));
    const dialog = screen.getByRole('dialog', { name: 'Ali' });
    expect(heading(dialog, 'Ali')).toMatch(/titleHidden/u);

    fireEvent.click(within(dialog).getByRole('button', { name: /^Change points/u }));
    expect(within(dialog).getByRole('spinbutton', { name: 'Total points' })).toBeTruthy();
    expect(heading(dialog, 'Ali')).not.toMatch(/titleHidden/u);
  });

  it('asks before removing a player, then closes', async () => {
    render(<MembersList poolId="p" members={[member('Ali'), member('Kaveh')]} />);
    fireEvent.click(optionsOf('Kaveh'));
    fireEvent.click(screen.getByRole('button', { name: /^Remove from league/u }));
    expect(runMemberAction).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Remove Kaveh' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(runMemberAction).toHaveBeenCalledExactlyOnceWith('p', 'kaveh', 'remove');
    expect(screen.queryByText(/^That didn’t work/u)).toBeNull();
  });

  it('starts on the options again after it was closed on another step', () => {
    render(<MembersList poolId="p" members={[member('Ali')]} />);
    fireEvent.click(optionsOf('Ali'));
    fireEvent.click(screen.getByRole('button', { name: /^Remove from league/u }));
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    fireEvent.click(optionsOf('Ali'));
    expect(screen.getByRole('button', { name: /^Make co-admin/u })).toBeTruthy();
  });

  it('says so above the list when a change fails', async () => {
    vi.mocked(runMemberAction).mockResolvedValue(false);
    render(<MembersList poolId="p" members={[member('Ali')]} />);
    fireEvent.click(optionsOf('Ali'));
    fireEvent.click(screen.getByRole('button', { name: /^Make co-admin/u }));
    expect(await screen.findByText(/^That didn’t work/u)).toBeTruthy();
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });

  it('has no menu for a player the viewer can do nothing to', () => {
    render(<MembersList poolId="p" members={[member('Ali', { actions: [] })]} />);
    expect(screen.queryByRole('button')).toBeNull();
  });
});
