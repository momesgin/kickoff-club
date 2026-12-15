import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { PoolList } from './PoolList.tsx';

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
  href: `/pools/${name.toLowerCase()}/picks`,
}));

const pools = () => within(screen.getByRole('list', { name: 'Your pools' })).getAllByRole('link');

describe('PoolList', () => {
  it('shows the first few pools and a button for the rest', () => {
    render(<PoolList rows={rows} shown={6} />);
    expect(pools()).toHaveLength(6);
    const button = screen.getByRole('link', { name: 'Show all 9 pools' });
    expect(button.getAttribute('href')).toBe('/pools?all=1');
  });

  it('shows every pool when the button is pressed, with focus on the first new one', () => {
    render(<PoolList rows={rows} shown={6} />);
    fireEvent.click(screen.getByRole('link', { name: 'Show all 9 pools' }));
    expect(pools()).toHaveLength(9);
    expect(document.activeElement?.textContent).toContain('Golf');
    expect(screen.queryByRole('link', { name: 'Show all 9 pools' })).toBeNull();
  });

  it('starts with every pool when the page is opened that way', () => {
    render(<PoolList rows={rows} shown={6} open />);
    expect(pools()).toHaveLength(9);
    expect(screen.queryByRole('link', { name: /Show all/u })).toBeNull();
  });

  it('has no button when every pool already shows', () => {
    render(<PoolList rows={rows.slice(0, 4)} shown={4} />);
    expect(pools()).toHaveLength(4);
    expect(screen.queryByRole('link', { name: /Show all/u })).toBeNull();
  });

  it('names its list and button for the finished pools (#412)', () => {
    render(
      <PoolList
        rows={rows}
        shown={6}
        label="Finished pools"
        allHref="/pools?finished=1"
        noun="finished pools"
      />,
    );
    const finished = within(screen.getByRole('list', { name: 'Finished pools' }));
    expect(finished.getAllByRole('link')).toHaveLength(6);
    const button = screen.getByRole('link', { name: 'Show all 9 finished pools' });
    expect(button.getAttribute('href')).toBe('/pools?finished=1');
  });
});
