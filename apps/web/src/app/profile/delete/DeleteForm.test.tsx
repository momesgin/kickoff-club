import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DeleteForm } from './DeleteForm.tsx';

const actions = vi.hoisted(() => ({ deleteMyAccount: vi.fn() }));
vi.mock('../actions.ts', () => actions);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('DeleteForm', () => {
  it('says what goes before deleting', () => {
    render(<DeleteForm email="sam@example.com" />);

    expect(screen.getByText(/deletes sam@example.com/u)).toBeTruthy();
    expect(screen.getByText(/every pick you made/u)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Keep my account' }).getAttribute('href')).toBe(
      '/profile',
    );
  });

  it('explains why an admin with players cannot leave yet', async () => {
    actions.deleteMyAccount.mockResolvedValue({ soleAdminOf: ['Sunday Picks'] });
    render(<DeleteForm email="sam@example.com" />);

    fireEvent.click(screen.getByRole('button', { name: 'Delete my account' }));

    expect((await screen.findByRole('alert')).textContent).toMatch(/only admin of Sunday Picks/u);
  });
});
