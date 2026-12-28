import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { WhoIsIn } from './WhoIsIn.tsx';

afterEach(cleanup);

describe('WhoIsIn', () => {
  it('says how many are in and lists who is still to pick', () => {
    render(
      <WhoIsIn
        view={{
          inLine: '6 of 9 are in',
          stillToPick: [{ membershipId: 'm-mi', name: 'Michael', detail: '3 of 10 picked' }],
        }}
      />,
    );

    expect(screen.getByRole('heading', { name: '6 of 9 are in' })).toBeTruthy();
    expect(screen.getByRole('listitem').textContent).toContain('Michael3 of 10 picked');
    // Reminding someone stays on the admin's page.
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('shows the count alone when there is nobody to list', () => {
    render(<WhoIsIn view={{ inLine: '1200 of 1480 are in', stillToPick: [] }} />);

    expect(screen.getByRole('heading', { name: '1200 of 1480 are in' })).toBeTruthy();
    expect(screen.queryByText('Still to pick')).toBeNull();
    expect(screen.queryByRole('list')).toBeNull();
  });
});
