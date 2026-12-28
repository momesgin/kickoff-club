import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { verifyEmailCode } from '../../../lib/auth/client.ts';
import { rememberEmail } from '../pending-email.ts';
import { CodeForm } from './CodeForm.tsx';

import type { AuthResult } from '../../../lib/auth/client.ts';

const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('../../../lib/pwa/installed.ts', () => ({ isInstalled: () => false }));
vi.mock(import('../../../lib/auth/client.ts'), async (importOriginal) => ({
  ...(await importOriginal()),
  verifyEmailCode: vi.fn(),
}));

const email = 'player@example.com';
const field = () => screen.getByLabelText('6-digit code');
const paste = (text: string) =>
  fireEvent.paste(field(), { clipboardData: { getData: () => text } });
const submit = () => {
  const form = field().closest('form');
  if (!form) throw new Error('The code field is not in a form.');
  fireEvent.submit(form);
};

/** Holds each request until the test answers it. */
let answer: (result: AuthResult) => Promise<void>;

beforeEach(() => {
  vi.clearAllMocks();
  rememberEmail(email);
  vi.mocked(verifyEmailCode).mockImplementation(
    () =>
      new Promise((resolve) => {
        answer = async (result) => {
          await act(async () => {
            resolve(result);
            await Promise.resolve();
          });
        };
      }),
  );
});

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  window.location.hash = '';
});

describe('CodeForm', () => {
  it('signs in as soon as the code is pasted', async () => {
    render(<CodeForm />);
    paste('123 456');
    expect(verifyEmailCode).toHaveBeenCalledExactlyOnceWith(email, '123456');
    await answer({ ok: true, leaving: false });
    expect(router.replace).toHaveBeenCalledExactlyOnceWith('/');
  });

  it('sends the code once when the phone fills it in and sends the form too', async () => {
    render(<CodeForm />);
    fireEvent.change(field(), { target: { value: '123456' } });
    submit();
    await answer({ ok: true, leaving: false });
    submit();
    expect(verifyEmailCode).toHaveBeenCalledExactlyOnceWith(email, '123456');
  });

  it('sends the next pasted code after a wrong one', async () => {
    render(<CodeForm />);
    paste('111111');
    await answer({ ok: false, reason: 'invalid-code' });
    expect(screen.getByText(/That code doesn't match/u)).toBeDefined();
    paste('222222');
    expect(verifyEmailCode).toHaveBeenCalledTimes(2);
    expect(verifyEmailCode).toHaveBeenLastCalledWith(email, '222222');
  });

  it('waits for Sign in when the code is typed by hand', () => {
    render(<CodeForm />);
    for (const value of ['1', '12', '123', '1234', '12345', '123456']) {
      fireEvent.change(field(), { target: { value } });
    }
    expect(verifyEmailCode).not.toHaveBeenCalled();
    submit();
    expect(verifyEmailCode).toHaveBeenCalledExactlyOnceWith(email, '123456');
  });
});
