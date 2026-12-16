import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DeleteForm } from './DeleteForm.tsx';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const deleteButton = () =>
  screen.getByRole<HTMLButtonElement>('button', { name: 'Delete Office League' });

describe('DeleteForm', () => {
  it('says who loses the league and keeps the button off until the name is typed', () => {
    render(<DeleteForm poolName="Office League" playerCount={12} poolId="p1" action={vi.fn()} />);

    expect(screen.getByText(/deletes Office League for you and 11 other players/u)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Keep the league' }).getAttribute('href')).toBe(
      '/leagues/p1/manage/settings',
    );
    expect(deleteButton().disabled).toBe(true);

    fireEvent.change(screen.getByLabelText('Type Office League to confirm'), {
      target: { value: ' office league ' },
    });
    expect(deleteButton().disabled).toBe(false);
  });

  it('shows the error the server sends back', async () => {
    const action = vi.fn().mockResolvedValue({ error: 'Only the admin can delete the league.' });
    render(<DeleteForm poolName="Office League" playerCount={1} poolId="p1" action={action} />);
    expect(screen.getByText(/deletes Office League for you straight away/u)).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Type Office League to confirm'), {
      target: { value: 'Office League' },
    });
    fireEvent.click(deleteButton());

    expect(await screen.findByText('Only the admin can delete the league.')).toBeTruthy();
  });
});
