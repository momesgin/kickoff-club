import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SignInForm } from './SignInForm.tsx';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(cleanup);

describe('SignInForm', () => {
  // Browsers only offer a saved email when the field says what it holds (#159).
  it('marks the field as the email for autofill', () => {
    render(<SignInForm />);

    const field = screen.getByLabelText('Email');
    expect(field.getAttribute('name')).toBe('email');
    expect(field.getAttribute('type')).toBe('email');
    expect(field.getAttribute('autocomplete')).toBe('email');
    expect(field.closest('form')).not.toBeNull();
  });
});
