import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { PoolRow } from './PoolRow.tsx';

describe('PoolRow', () => {
  it('is one link to the pool, with the name first in its name', () => {
    render(<PoolRow name="Work pool" meta="3rd of 8" href="/pools/work" />);
    const link = screen.getByRole('link', { name: /^Work pool/ });
    expect(link.getAttribute('href')).toBe('/pools/work');
  });

  it('uses the first letter as the tile, whole even outside the basic plane', () => {
    const { container } = render(<PoolRow name="𝔸lpha" meta="" href="#" />);
    expect(container.querySelector('[aria-hidden="true"]')?.textContent).toBe('𝔸');
  });

  it("shows the pool's logo in place of the letter when it has one", () => {
    const { container } = render(
      <PoolRow name="Sunday" meta="" href="#" logo={{ src: '/pools/p1/logo?v=1' }} />,
    );
    expect(container.querySelector('img')?.getAttribute('src')).toBe('/pools/p1/logo?v=1');
    expect(container.querySelector('img')?.parentElement?.parentElement?.textContent).toBe('');
  });

  it('shows the Admin badge for admins', () => {
    render(<PoolRow name="Sunday" meta="" href="#" admin />);
    expect(screen.getByText('Admin')).toBeTruthy();
  });

  it('has a chevron and no button without onOptions', () => {
    render(<PoolRow name="Sunday" meta="" href="#" />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('with onOptions, keeps the pool one link and adds a menu button beside it', () => {
    const onOptions = vi.fn();
    render(<PoolRow name="Sunday" meta="2nd of 6" href="/pools/s" onOptions={onOptions} />);

    const link = screen.getByRole('link', { name: /^Sunday/ });
    expect(link.getAttribute('href')).toBe('/pools/s');
    const button = screen.getByRole('button', { name: 'Options for Sunday' });
    expect(link.contains(button)).toBe(false);
    expect(button.getAttribute('aria-haspopup')).toBe('dialog');

    fireEvent.click(button);
    expect(onOptions).toHaveBeenCalledOnce();
  });
});
