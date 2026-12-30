import { fireEvent, render, screen, within } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { PoolRow } from './PoolRow.tsx';

describe('PoolRow', () => {
  it('is one link to the league, with the name first in its name', () => {
    render(<PoolRow name="Work league" meta="3rd of 8" href="/leagues/work" />);
    const link = screen.getByRole('link', { name: /^Work league/ });
    expect(link.getAttribute('href')).toBe('/leagues/work');
  });

  it('uses the first letter as the tile, whole even outside the basic plane', () => {
    const { container } = render(<PoolRow name="𝔸lpha" meta="" href="#" />);
    expect(container.querySelector('[aria-hidden="true"]')?.textContent).toBe('𝔸');
  });

  it("shows the league's logo in place of the letter when it has one", () => {
    const { container } = render(
      <PoolRow name="Sunday" meta="" href="#" logo={{ src: '/leagues/p1/logo?v=1' }} />,
    );
    expect(container.querySelector('img')?.getAttribute('src')).toBe('/leagues/p1/logo?v=1');
    expect(container.querySelector('img')?.parentElement?.parentElement?.textContent).toBe('');
  });

  it('shows the Admin badge for admins', () => {
    render(<PoolRow name="Sunday" meta="" href="#" admin />);
    expect(screen.getByText('Admin')).toBeTruthy();
  });

  it('shows who can join as a badge before the meta (#528)', () => {
    const { rerender } = render(
      <PoolRow name="Sunday" meta="2nd of 10" href="/leagues/s" access="private" />,
    );
    const privateBadge = within(screen.getByRole('link')).getByText('Private');
    const privateLook = privateBadge.className;

    rerender(<PoolRow name="Sunday" meta="2nd of 10" href="/leagues/s" access="public" />);
    const publicBadge = within(screen.getByRole('link')).getByText('Public');
    expect(screen.queryByText('Private')).toBeNull();
    // Both badges look the same; the icon and the word tell them apart.
    expect(publicBadge.className).toBe(privateLook);
  });

  it('without a link, is no link and shows its action at the end (#530)', () => {
    render(
      <PoolRow
        name="Sunday League"
        meta="18 players"
        access="public"
        action={<button type="button">Join</button>}
      />,
    );
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByRole('button', { name: 'Join' })).toBeTruthy();
    expect(screen.getByText('Sunday League')).toBeTruthy();
  });

  it('has a chevron and no button without onOptions', () => {
    render(<PoolRow name="Sunday" meta="" href="#" />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('with onOptions, keeps the league one link and adds a menu button beside it', () => {
    const onOptions = vi.fn();
    render(<PoolRow name="Sunday" meta="2nd of 6" href="/leagues/s" onOptions={onOptions} />);

    const link = screen.getByRole('link', { name: /^Sunday/ });
    expect(link.getAttribute('href')).toBe('/leagues/s');
    const button = screen.getByRole('button', { name: 'Options for Sunday' });
    expect(link.contains(button)).toBe(false);
    expect(button.getAttribute('aria-haspopup')).toBe('dialog');

    fireEvent.click(button);
    expect(onOptions).toHaveBeenCalledOnce();
  });

  it('says whether the menu is open and hands over its button, to anchor the menu to (#681)', () => {
    const ref = createRef<HTMLButtonElement>();
    const row = { name: 'Sunday', meta: '', href: '#', onOptions: vi.fn(), optionsRef: ref };
    const { rerender } = render(<PoolRow {...row} optionsOpen={false} />);
    const button = screen.getByRole('button', { name: 'Options for Sunday' });
    expect(ref.current).toBe(button);
    expect(button.getAttribute('aria-expanded')).toBe('false');
    rerender(<PoolRow {...row} optionsOpen />);
    expect(button.getAttribute('aria-expanded')).toBe('true');
  });

  it('shows a footer under the name, inside the link when there is no menu (#556)', () => {
    render(<PoolRow name="Sunday" meta="6 players" href="/leagues/s" footer="1st · 94 points" />);
    const link = screen.getByRole('link', { name: /^Sunday/ });
    expect(within(link).getByText('1st · 94 points')).toBeTruthy();
  });

  it('keeps the footer out of the menu button (#556)', () => {
    render(
      <PoolRow
        name="Sunday"
        meta="6 players"
        href="/leagues/s"
        onOptions={vi.fn()}
        footer="1st · 94 points"
      />,
    );
    const button = screen.getByRole('button', { name: 'Options for Sunday' });
    expect(button.contains(screen.getByText('1st · 94 points'))).toBe(false);
  });
});
