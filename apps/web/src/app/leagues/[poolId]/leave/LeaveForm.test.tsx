import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LeaveForm } from './LeaveForm.tsx';

afterEach(() => {
  cleanup();
});

describe('LeaveForm', () => {
  it('says the points stay and offers a way back', () => {
    render(<LeaveForm poolName="Local League" points={229} action={vi.fn()} />);

    expect(screen.getByText('You’ll leave Local League straight away.')).toBeTruthy();
    expect(screen.getByText(/Your 229 points stay on the table/u)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Stay in the league' }).getAttribute('href')).toBe(
      '/leagues',
    );
  });

  it('says one point in the singular', () => {
    render(<LeaveForm poolName="Local League" points={1} action={vi.fn()} />);
    expect(screen.getByText(/Your 1 point stays on the table/u)).toBeTruthy();
  });

  it('shows the error the server sends back', async () => {
    const action = vi
      .fn()
      .mockResolvedValue({ error: 'You run this league, so you can’t leave it.' });
    render(<LeaveForm poolName="Local League" points={3} action={action} />);

    fireEvent.click(screen.getByRole('button', { name: 'Leave Local League' }));

    expect((await screen.findByRole('alert')).textContent).toBe(
      'You run this league, so you can’t leave it.',
    );
    expect(action).toHaveBeenCalledOnce();
  });
});
