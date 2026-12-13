import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { saveName } from './actions.ts';
import { NameForm } from './NameForm.tsx';

vi.mock('./actions.ts', () => ({ saveName: vi.fn() }));

afterEach(cleanup);

/** The form inside an open settings row, as on the Profile page (#279). */
const renderOpen = () => {
  const { container } = render(
    <details open>
      <summary>Display name</summary>
      <NameForm current="Sam" />
    </details>,
  );
  const details = container.querySelector('details');
  if (!details) throw new Error('no details');
  return details;
};

describe('NameForm', () => {
  // Browsers only offer a saved value when the field says what it holds (#159).
  it('lets the browser offer the first name', () => {
    renderOpen();

    const field = screen.getByLabelText('Display name');
    expect(field.getAttribute('name')).toBe('name');
    expect(field.getAttribute('autocomplete')).toBe('given-name');
  });

  it('Cancel puts the old name back and closes the row', () => {
    const details = renderOpen();
    const field = screen.getByLabelText<HTMLInputElement>('Display name');
    fireEvent.change(field, { target: { value: 'Alex' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(field.value).toBe('Sam');
    expect(details.open).toBe(false);
  });

  it('closes the row once the name is saved', async () => {
    vi.mocked(saveName).mockResolvedValue({ saved: true });
    const details = renderOpen();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Save' }));
      await Promise.resolve();
    });
    expect(saveName).toHaveBeenCalled();
    expect(details.open).toBe(false);
  });

  it('keeps the row open and shows the error when saving fails', async () => {
    vi.mocked(saveName).mockResolvedValue({ error: 'Enter your name.' });
    const details = renderOpen();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Save' }));
      await Promise.resolve();
    });
    expect(screen.getByText('Enter your name.')).toBeTruthy();
    expect(details.open).toBe(true);
  });
});
