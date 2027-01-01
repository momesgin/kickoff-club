import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { WelcomeForm } from './WelcomeForm.tsx';

const { saveWelcome } = vi.hoisted(() => ({ saveWelcome: vi.fn() }));
vi.mock('./actions.ts', () => ({ saveWelcome }));

const emails = {
  receiptEmails: true,
  reminder: 'two_hours',
  reminderTime: null,
  revealAlerts: false,
} as const;

const inZone = (timeZone: string) => {
  const real = Intl.DateTimeFormat().resolvedOptions();
  vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({
    ...real,
    timeZone,
  });
  render(
    <WelcomeForm
      initialName="alex.reed"
      initialEmails={emails}
      timeZones={[
        { value: 'America/Vancouver', label: 'Vancouver' },
        { value: 'Europe/Kiev', label: 'Kiev' },
      ]}
    />,
  );
  return screen.getByLabelText<HTMLSelectElement>('Time zone');
};
const submitted = async () => {
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  await vi.waitFor(() => {
    expect(saveWelcome).toHaveBeenCalledOnce();
  });
  return saveWelcome.mock.calls[0]?.[1] as FormData;
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  saveWelcome.mockReset();
});

describe('WelcomeForm (#715)', () => {
  it('fills in the browser’s time zone and the usual emails, so a name is enough', async () => {
    expect(inZone('America/Vancouver').value).toBe('America/Vancouver');
    fireEvent.change(screen.getByLabelText('Your name'), { target: { value: 'Alex' } });
    expect(screen.getByText('AL')).toBeTruthy();

    const form = await submitted();

    expect(form.get('name')).toBe('Alex');
    expect(form.get('timeZone')).toBe('America/Vancouver');
    expect(JSON.parse(form.get('emails') as string)).toEqual(emails);
  });

  it('sends the emails the player chose', async () => {
    inZone('America/Vancouver');
    fireEvent.click(screen.getByRole('switch', { name: /Reveal alert/u }));
    fireEvent.click(screen.getByRole('radio', { name: 'Custom' }));
    fireEvent.change(screen.getByLabelText('Reminder time'), { target: { value: '09:00' } });

    const form = await submitted();

    expect(JSON.parse(form.get('emails') as string)).toEqual({
      receiptEmails: true,
      reminder: 'custom',
      reminderTime: '09:00',
      revealAlerts: true,
    });
    expect(form.get('reminderTime')).toBe('09:00');
  });

  it('has the player choose when the browser hides its time zone', () => {
    const select = inZone('UTC');
    expect(select.value).toBe('');
    expect(select.required).toBe(true);
  });

  it('keeps a zone the list has under another name', () => {
    const select = inZone('Europe/Kyiv');
    expect(select.value).toBe('Europe/Kyiv');
    expect(select.selectedOptions[0]?.textContent).toBe('Kyiv');
  });
});
