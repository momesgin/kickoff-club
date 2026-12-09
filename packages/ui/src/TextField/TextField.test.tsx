import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { TextField } from './TextField.tsx';

describe('TextField', () => {
  it('labels the input', () => {
    render(<TextField label="Pool name" />);
    expect(screen.getByRole('textbox', { name: 'Pool name' })).toBeTruthy();
  });

  it('describes the input with the hint and the error, in that order', () => {
    render(<TextField label="Pool name" hint="Up to 40." error="Too short." />);
    const input = screen.getByRole('textbox');
    const ids = input.getAttribute('aria-describedby')?.split(' ') ?? [];
    expect(ids.map((id) => document.getElementById(id)?.textContent)).toEqual([
      'Up to 40.',
      'Too short.',
    ]);
    expect(input.getAttribute('aria-invalid')).toBe('true');
  });

  it('keeps a description passed in by the caller', () => {
    render(<TextField label="Pool name" aria-describedby="extra" hint="Hint" />);
    expect(screen.getByRole('textbox').getAttribute('aria-describedby')).toMatch(/^extra /);
  });

  it('is not invalid and has no description without hint or error', () => {
    render(<TextField label="Pool name" />);
    const input = screen.getByRole('textbox');
    expect(input.hasAttribute('aria-describedby')).toBe(false);
    expect(input.hasAttribute('aria-invalid')).toBe(false);
  });

  it('uses the given id', () => {
    render(<TextField label="Email" id="email" type="email" />);
    expect(screen.getByLabelText('Email').id).toBe('email');
  });
});
