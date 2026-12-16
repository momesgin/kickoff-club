import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';

import { PoolList } from './PoolList.tsx';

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

const rows = [
  'Alpha',
  'Bravo',
  'Charlie',
  'Delta',
  'Echo',
  'Foxtrot',
  'Golf',
  'Hotel',
  'India',
].map((name) => ({
  name,
  meta: 'Premier League · 2 players',
  href: `/leagues/${name.toLowerCase()}/picks`,
  leaveHref: `/leagues/${name.toLowerCase()}/leave`,
}));

const pools = () => within(screen.getByRole('list', { name: 'Your leagues' })).getAllByRole('link');

describe('PoolList', () => {
  it('shows the first few leagues and a button for the rest', () => {
    render(<PoolList rows={rows} shown={6} />);
    expect(pools()).toHaveLength(6);
    const button = screen.getByRole('link', { name: 'Show all 9 leagues' });
    expect(button.getAttribute('href')).toBe('/leagues?all=1');
  });

  it('shows every league when the button is pressed, with focus on the first new one', () => {
    render(<PoolList rows={rows} shown={6} />);
    fireEvent.click(screen.getByRole('link', { name: 'Show all 9 leagues' }));
    expect(pools()).toHaveLength(9);
    expect(document.activeElement?.textContent).toContain('Golf');
    expect(screen.queryByRole('link', { name: 'Show all 9 leagues' })).toBeNull();
  });

  it('starts with every league when the page is opened that way', () => {
    render(<PoolList rows={rows} shown={6} open />);
    expect(pools()).toHaveLength(9);
    expect(screen.queryByRole('link', { name: /Show all/u })).toBeNull();
  });

  it('has no button when every league already shows', () => {
    render(<PoolList rows={rows.slice(0, 4)} shown={4} />);
    expect(pools()).toHaveLength(4);
    expect(screen.queryByRole('link', { name: /Show all/u })).toBeNull();
  });

  it('names its list and button for the finished leagues (#412)', () => {
    render(
      <PoolList
        rows={rows}
        shown={6}
        label="Finished leagues"
        allHref="/leagues?finished=1"
        noun="finished leagues"
      />,
    );
    const finished = within(screen.getByRole('list', { name: 'Finished leagues' }));
    expect(finished.getAllByRole('link')).toHaveLength(6);
    const button = screen.getByRole('link', { name: 'Show all 9 finished leagues' });
    expect(button.getAttribute('href')).toBe('/leagues?finished=1');
  });

  it("opens a league's menu with Open league and Leave league (#438)", () => {
    render(<PoolList rows={rows.slice(0, 2)} shown={2} />);
    fireEvent.click(screen.getByRole('button', { name: 'Options for Bravo' }));

    const menu = screen.getByRole('dialog', { name: 'Bravo' });
    expect(within(menu).getByRole('link', { name: 'Open league' }).getAttribute('href')).toBe(
      '/leagues/bravo/picks',
    );
    expect(within(menu).getByRole('link', { name: 'Leave league' }).getAttribute('href')).toBe(
      '/leagues/bravo/leave',
    );
  });

  it('has no Leave league in the menu of a league like EPL (#450)', () => {
    const epl = { name: 'EPL', meta: 'Premier League · 2 players', href: '/leagues/epl/table' };
    render(<PoolList rows={[epl]} shown={1} />);
    fireEvent.click(screen.getByRole('button', { name: 'Options for EPL' }));

    const menu = screen.getByRole('dialog', { name: 'EPL' });
    expect(within(menu).getByRole('link', { name: 'Open league' })).toBeTruthy();
    expect(within(menu).queryByRole('link', { name: 'Leave league' })).toBeNull();
  });
});
