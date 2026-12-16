import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Pager } from './Pager.tsx';

describe('Pager', () => {
  it('links to the pages either side, with where the rows are between', () => {
    render(<Pager label="51–100 of 240 players" previous="?page=1" next="?page=3" />);

    expect(screen.getByRole('navigation', { name: 'Pages' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Previous' }).getAttribute('href')).toBe('?page=1');
    expect(screen.getByRole('link', { name: 'Next' }).getAttribute('href')).toBe('?page=3');
    expect(screen.getByText('51–100 of 240 players')).toBeTruthy();
  });

  it('leaves out the link at either end, keeping its space', () => {
    render(<Pager label="1–50 of 240 players" next="?page=2" aria-label="Table pages" />);

    expect(screen.getByRole('navigation', { name: 'Table pages' })).toBeTruthy();
    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(screen.getByText('Previous').getAttribute('aria-hidden')).toBe('true');
  });
});
