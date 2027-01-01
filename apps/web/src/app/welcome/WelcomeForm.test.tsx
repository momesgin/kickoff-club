import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { WelcomeForm } from './WelcomeForm.tsx';

const { saveWelcome } = vi.hoisted(() => ({ saveWelcome: vi.fn() }));
vi.mock('./actions.ts', () => ({ saveWelcome }));

const inZone = (timeZone: string) => {
  const real = Intl.DateTimeFormat().resolvedOptions();
  vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({
    ...real,
    timeZone,
  });
  render(
    <WelcomeForm
      initialName="alex.reed"
      timeZones={[{ value: 'Europe/London', label: 'London' }]}
    />,
  );
};
const submit = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  saveWelcome.mockReset();
});

describe('WelcomeForm (#715)', () => {
  it('asks for the name only, and sends the browser’s time zone with it', async () => {
    inZone('America/Vancouver');
    expect(screen.queryByLabelText('Time zone')).toBeNull();
    fireEvent.change(screen.getByLabelText('Your name'), { target: { value: 'Alex' } });
    expect(screen.getByText('AL')).toBeTruthy();

    submit();

    await vi.waitFor(() => {
      expect(saveWelcome).toHaveBeenCalledOnce();
    });
    const form = saveWelcome.mock.calls[0]?.[1] as FormData;
    expect(Object.fromEntries(form)).toEqual({ name: 'Alex', timeZone: 'America/Vancouver' });
  });

  it('asks for the time zone when the browser doesn’t say it', () => {
    inZone('UTC');
    const select = screen.getByLabelText<HTMLSelectElement>('Time zone');
    expect(select.value).toBe('');
    expect(select.required).toBe(true);
  });

  it('asks for the time zone when the server doesn’t know the browser’s', async () => {
    saveWelcome.mockResolvedValue({ errors: { timeZone: 'Choose a time zone from the list.' } });
    inZone('Mars/Olympus');
    submit();
    expect(await screen.findByLabelText('Time zone')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toBe('Choose a time zone from the list.');
  });
});
