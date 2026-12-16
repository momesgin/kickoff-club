import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DetailForm } from './DetailForm.tsx';

import type { DetailState } from './actions.ts';

vi.mock('./actions.ts', () => ({}));

afterEach(cleanup);

/** The form inside an open settings row, as on the Settings page (#239). */
const renderOpen = (action: (previous: DetailState, form: FormData) => Promise<DetailState>) => {
  const { container } = render(
    <details open>
      <summary>Name</summary>
      <DetailForm
        action={action}
        label="League name"
        name="name"
        current="Sunday Picks"
        maxLength={40}
        hint="Shown to every player."
        required
      />
    </details>,
  );
  const details = container.querySelector('details');
  if (!details) throw new Error('no details');
  return details;
};

describe('DetailForm', () => {
  it('Cancel puts the old value back and closes the row', () => {
    const details = renderOpen(vi.fn<() => Promise<DetailState>>());
    const field = screen.getByLabelText<HTMLInputElement>('League name');
    fireEvent.change(field, { target: { value: 'Something else' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(field.value).toBe('Sunday Picks');
    expect(details.open).toBe(false);
  });

  it('closes the row once the change is saved', async () => {
    const action = vi.fn(() => Promise.resolve<DetailState>({ saved: true }));
    const details = renderOpen(action);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Save' }));
      await Promise.resolve();
    });
    expect(action).toHaveBeenCalled();
    expect(details.open).toBe(false);
  });

  it('keeps the row open and shows the error when saving fails', async () => {
    const action = vi.fn(() => Promise.resolve<DetailState>({ error: 'Check the name.' }));
    const details = renderOpen(action);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Save' }));
      await Promise.resolve();
    });
    expect(await screen.findByText('Check the name.')).toBeTruthy();
    expect(details.open).toBe(true);
  });
});
