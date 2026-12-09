import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { SheetItem } from './SheetItem.tsx';

describe('SheetItem', () => {
  it('is a button when it acts', () => {
    const onClick = vi.fn();
    render(<SheetItem onClick={onClick}>Make co-admin</SheetItem>);
    fireEvent.click(screen.getByRole('button', { name: 'Make co-admin' }));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('is a link when it navigates, marked as the current page when current', () => {
    render(
      <SheetItem href="/pools/sunday" current>
        Sunday League
      </SheetItem>,
    );
    const link = screen.getByRole('link', { name: 'Sunday League' });
    expect(link.getAttribute('href')).toBe('/pools/sunday');
    expect(link.getAttribute('aria-current')).toBe('page');
  });

  it('marks a current button choice without a page', () => {
    render(
      <SheetItem current onClick={vi.fn()}>
        Matchweek 14
      </SheetItem>,
    );
    expect(screen.getByRole('button').getAttribute('aria-current')).toBe('true');
  });
});
