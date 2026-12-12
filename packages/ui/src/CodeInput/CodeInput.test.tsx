import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { CodeInput, digitsOnly } from './CodeInput.tsx';

describe('digitsOnly', () => {
  it.each([
    ['123456', '123456'],
    ['123 456', '123456'],
    ['12-34-56', '123456'],
    ['abc', ''],
    ['1234567', '123456'],
  ])('%j → %j', (text, expected) => {
    expect(digitsOnly(text, 6)).toBe(expected);
  });
});

describe('CodeInput', () => {
  const type = (value: string) => {
    fireEvent.change(screen.getByRole('textbox'), { target: { value } });
  };

  it('is one labelled input set up for one-time codes', () => {
    render(<CodeInput label="Sign-in code" />);
    const input = screen.getByRole('textbox', { name: 'Sign-in code' });
    expect(input.getAttribute('autocomplete')).toBe('one-time-code');
    expect(input.getAttribute('inputmode')).toBe('numeric');
    // A maxlength would cut "123 456" to "123 45" on paste, before the space is stripped.
    expect(input.hasAttribute('maxlength')).toBe(false);
  });

  it('shows each digit in its own box', () => {
    const { container } = render(<CodeInput label="Code" defaultValue="481" />);
    const cells = container.querySelectorAll('[aria-hidden="true"] > span');
    expect(Array.from(cells, (cell) => cell.textContent)).toEqual(['4', '8', '1', '', '', '']);
  });

  it('accepts a pasted code with a space in it', () => {
    const onComplete = vi.fn();
    render(<CodeInput label="Code" onComplete={onComplete} />);
    type('123 456');
    expect(screen.getByRole('textbox')).toHaveProperty('value', '123456');
    expect(onComplete).toHaveBeenCalledWith('123456');
  });

  it('reports each change and completes once', () => {
    const onValueChange = vi.fn();
    const onComplete = vi.fn();
    render(<CodeInput label="Code" onValueChange={onValueChange} onComplete={onComplete} />);
    type('12345');
    type('123456');
    expect(onValueChange).toHaveBeenLastCalledWith('123456');
    expect(onComplete).toHaveBeenCalledExactlyOnceWith('123456');
  });

  it('follows a controlled value', () => {
    const { rerender } = render(<CodeInput label="Code" value="12" />);
    expect(screen.getByRole('textbox')).toHaveProperty('value', '12');
    rerender(<CodeInput label="Code" value="12 34" />);
    expect(screen.getByRole('textbox')).toHaveProperty('value', '1234');
  });

  it('marks itself invalid and describes the error', () => {
    render(<CodeInput label="Code" error="Expired" />);
    const input = screen.getByRole('textbox');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    const errorId = input.getAttribute('aria-describedby') ?? '';
    expect(document.getElementById(errorId)?.textContent).toBe('Expired');
  });

  it('puts the cursor in the boxes when asked (#209)', () => {
    render(<CodeInput label="6-digit code" focusOnMount />);
    expect(document.activeElement).toBe(screen.getByLabelText('6-digit code'));
  });
});
