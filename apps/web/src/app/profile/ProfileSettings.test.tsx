import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ProfileSettings } from './ProfileSettings.tsx';

import type { EmailPreferences } from '@kickoff/db';

const actions = vi.hoisted(() => ({ saveEmailPreferences: vi.fn(() => Promise.resolve()) }));
vi.mock('./actions.ts', () => actions);
const theme = vi.hoisted(() => ({ setTheme: vi.fn(() => Promise.resolve()) }));
vi.mock('../../lib/theme/actions.ts', () => theme);

const emails: EmailPreferences = {
  receiptEmails: true,
  reminder: 'two_hours',
  revealAlerts: true,
  weeklyRecap: false,
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('ProfileSettings', () => {
  it('explains why the picks email helps on other devices', () => {
    render(<ProfileSettings theme="system" emails={emails} />);
    expect(
      screen.getByRole('switch', { name: /only the device you picked on can show them/u }),
    ).toBeTruthy();
  });

  it('shows the saved settings', () => {
    render(<ProfileSettings theme="dark" emails={emails} />);

    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Dark' }).checked).toBe(true);
    expect(screen.getByRole<HTMLInputElement>('radio', { name: '2 hours' }).checked).toBe(true);
    expect(
      screen.getByRole<HTMLInputElement>('switch', { name: /Email me my picks/u }).checked,
    ).toBe(true);
    expect(screen.getByRole<HTMLInputElement>('switch', { name: /Weekly recap/u }).checked).toBe(
      false,
    );
  });

  it('saves only the setting that changed', async () => {
    render(<ProfileSettings theme="system" emails={emails} />);

    fireEvent.click(screen.getByRole('switch', { name: /Email me my picks/u }));
    fireEvent.click(screen.getByRole('radio', { name: '1 day' }));

    await waitFor(() => {
      expect(actions.saveEmailPreferences).toHaveBeenCalledTimes(2);
    });
    expect(actions.saveEmailPreferences).toHaveBeenNthCalledWith(1, { receiptEmails: false });
    expect(actions.saveEmailPreferences).toHaveBeenNthCalledWith(2, { reminder: 'day_before' });
  });

  it('puts a switch back and says so when saving fails', async () => {
    actions.saveEmailPreferences.mockRejectedValueOnce(new Error('offline'));
    render(<ProfileSettings theme="system" emails={emails} />);
    const recap = screen.getByRole<HTMLInputElement>('switch', { name: /Weekly recap/u });

    fireEvent.click(recap);

    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(recap.checked).toBe(false);
  });

  it('sends the theme choice to the server', async () => {
    render(<ProfileSettings theme="system" emails={emails} />);

    fireEvent.click(screen.getByRole('radio', { name: 'Light' }));

    await waitFor(() => {
      expect(theme.setTheme).toHaveBeenCalledTimes(1);
    });
    const [form] = theme.setTheme.mock.calls[0] as unknown as [FormData];
    expect(form.get('theme')).toBe('light');
  });
});
