import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { PoolList } from './PoolList.tsx';

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('./actions.ts', () => ({ joinPublicLeagueAction: vi.fn() }));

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
  meta: '2 players',
  href: `/leagues/${name.toLowerCase()}/picks`,
  menu: [
    { label: 'Table', href: `/leagues/${name.toLowerCase()}/table` },
    { label: 'Leave league', href: `/leagues/${name.toLowerCase()}/leave`, danger: true as const },
  ],
}));

const items = (list = 'Leagues') =>
  within(screen.getByRole('list', { name: list }))
    .getAllByRole('listitem')
    .map((item) => item.textContent);
const pools = (list?: string) => items(list).filter((text) => !text.startsWith('Show all'));

describe('PoolList', () => {
  it('shows the first few leagues and a button for the rest', () => {
    render(<PoolList rows={rows} shown={6} />);
    expect(pools()).toHaveLength(6);
    const button = screen.getByRole('link', { name: 'Show all 9 private leagues' });
    expect(button.getAttribute('href')).toBe('/leagues?all=1');
  });

  it('shows every league when the button is pressed, with focus on the first new one', () => {
    render(<PoolList rows={rows} shown={6} />);
    fireEvent.click(screen.getByRole('link', { name: 'Show all 9 private leagues' }));
    expect(pools()).toHaveLength(9);
    expect(document.activeElement?.textContent).toContain('Golf');
    expect(screen.queryByRole('link', { name: 'Show all 9 private leagues' })).toBeNull();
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

  it('lists private leagues first, then pending, your public ones and those to join (#677)', () => {
    render(
      <PoolList
        rows={rows}
        shown={6}
        pending={[{ poolId: 'p', name: 'Waiting', href: '/join/abc' }]}
        publicRows={[{ name: 'EPL', meta: '40 players', href: '/leagues/epl/table', menu: [] }]}
        joinable={[{ poolId: 'q', name: 'Late Crew', meta: '8 players' }]}
      />,
    );
    const last = items().slice(5);
    const order = ['Foxtrot', 'Show all 9 private leagues', 'Waiting', 'EPL', 'Late Crew'];
    expect(last).toEqual(order.map((name) => expect.stringContaining(name) as string));
    expect(screen.getByRole('button', { name: 'Join Late Crew' })).toBeTruthy();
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
    expect(pools('Finished leagues')).toHaveLength(6);
    const button = screen.getByRole('link', { name: 'Show all 9 finished leagues' });
    expect(button.getAttribute('href')).toBe('/leagues?finished=1');
  });

  it("opens a league's menu with its links (#438)", () => {
    render(<PoolList rows={rows.slice(0, 2)} shown={2} />);
    fireEvent.click(screen.getByRole('button', { name: 'Options for Bravo' }));

    const menu = screen.getByRole('dialog', { name: 'Bravo' });
    const links = within(menu).getAllByRole('link');
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Table', '/leagues/bravo/table'],
      ['Leave league', '/leagues/bravo/leave'],
    ]);
  });

  it("opens the menu at that league's own button on wide screens (#681)", () => {
    render(<PoolList rows={rows.slice(0, 2)} shown={2} />);
    const button = screen.getByRole('button', { name: 'Options for Bravo' });
    expect(button.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(button);
    expect(button.getAttribute('aria-expanded')).toBe('true');

    const menu = screen.getByRole('dialog', { name: 'Bravo' });
    expect(menu.className).toMatch(/anchored/u);
    expect(menu.className).not.toMatch(/centred/u);
    // The card beside it already says which league, so the name is only read, not shown.
    expect(within(menu).getByRole('heading', { name: 'Bravo' }).parentElement?.className).toMatch(
      /titleHidden/u,
    );
    const names = ['Alpha', 'Bravo'].map((name) =>
      screen
        .getByRole('button', { name: `Options for ${name}`, hidden: true })
        .style.getPropertyValue('anchor-name'),
    );
    expect(names[1]).toMatch(/^--sheet-/u);
    expect(names[0]).not.toBe(names[1]);

    fireEvent.keyDown(menu, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });

  it.each([
    { screen: 'a phone', wide: false, calls: [] },
    {
      screen: 'a wide screen',
      wide: true,
      calls: [['/leagues/alpha/manage/members?invite=1', { scroll: false }]],
    },
  ])('opens Invite players the right way on $screen (#708)', ({ wide, calls }) => {
    vi.stubGlobal('matchMedia', () => ({ matches: wide }));
    push.mockClear();
    const menu = [
      { label: 'Invite players', href: '/leagues/alpha/invite', invite: true as const },
    ];
    render(<PoolList rows={rows.slice(0, 1).map((row) => ({ ...row, menu }))} shown={1} />);
    const link = screen.getByRole('link', { name: 'Invite players', hidden: true });
    expect(link.getAttribute('href')).toBe('/leagues/alpha/invite');
    // jsdom can't follow links, so a click the app leaves alone stops here.
    window.addEventListener(
      'click',
      (event) => {
        event.preventDefault();
      },
      { once: true },
    );
    fireEvent.click(link);
    expect(push.mock.calls).toEqual(calls);
    vi.unstubAllGlobals();
  });
});
