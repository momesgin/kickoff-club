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
  reminderTime: null,
  revealAlerts: false,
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
    expect(screen.getByRole<HTMLInputElement>('switch', { name: /Reveal alert/u }).checked).toBe(
      false,
    );
    // The reminder comes first (#715).
    const text = document.body.textContent;
    expect(text.indexOf('Deadline reminder')).toBeLessThan(text.indexOf('Email me my picks'));
    // The recap email was never built, so its switch is gone (#600).
    expect(screen.queryByText(/recap/iu)).toBeNull();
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

  // A custom reminder time (#146).
  it('starts a custom reminder at 18:00 and saves a new time as soon as it is set (#728)', async () => {
    render(<ProfileSettings theme="system" emails={emails} />);
    expect(screen.queryByLabelText('Reminder time')).toBeNull();

    fireEvent.click(screen.getByRole('radio', { name: 'Custom' }));
    const time = screen.getByLabelText<HTMLInputElement>('Reminder time');
    expect(time.value).toBe('18:00');
    fireEvent.change(time, { target: { value: '09:30' } });

    await waitFor(() => {
      expect(actions.saveEmailPreferences).toHaveBeenCalledTimes(2);
    });
    expect(actions.saveEmailPreferences).toHaveBeenNthCalledWith(1, {
      reminder: 'custom',
      reminderTime: '18:00',
    });
    expect(actions.saveEmailPreferences).toHaveBeenNthCalledWith(2, { reminderTime: '09:30' });

    // A cleared field is not a time.
    fireEvent.change(time, { target: { value: '' } });
    expect(actions.saveEmailPreferences).toHaveBeenCalledTimes(2);
  });

  it('shows a saved custom time and keeps it when switching back to custom', () => {
    render(
      <ProfileSettings
        theme="system"
        emails={{ ...emails, reminder: 'custom', reminderTime: '07:15' }}
      />,
    );
    expect(screen.getByLabelText<HTMLInputElement>('Reminder time').value).toBe('07:15');
  });

  it('puts a switch back and says so when saving fails', async () => {
    actions.saveEmailPreferences.mockRejectedValueOnce(new Error('offline'));
    render(<ProfileSettings theme="system" emails={emails} />);
    const reveal = screen.getByRole<HTMLInputElement>('switch', { name: /Reveal alert/u });

    fireEvent.click(reveal);

    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(reveal.checked).toBe(false);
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
