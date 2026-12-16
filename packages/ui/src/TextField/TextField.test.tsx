import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { TextField } from './TextField.tsx';

describe('TextField', () => {
  it('keeps a hidden label for screen readers', () => {
    render(<TextField label="League name" hideLabel />);
    const input = screen.getByLabelText('League name');
    expect(input.tagName).toBe('INPUT');
    expect(screen.getByText('League name').className).toMatch(/visuallyHidden/u);
  });

  it('labels the input', () => {
    render(<TextField label="League name" />);
    expect(screen.getByRole('textbox', { name: 'League name' })).toBeTruthy();
  });

  it('describes the input with the hint and the error, in that order', () => {
    render(<TextField label="League name" hint="Up to 40." error="Too short." />);
    const input = screen.getByRole('textbox');
    const ids = input.getAttribute('aria-describedby')?.split(' ') ?? [];
    expect(ids.map((id) => document.getElementById(id)?.textContent)).toEqual([
      'Up to 40.',
      'Too short.',
    ]);
    expect(input.getAttribute('aria-invalid')).toBe('true');
  });

  it('keeps a description passed in by the caller', () => {
    render(<TextField label="League name" aria-describedby="extra" hint="Hint" />);
    expect(screen.getByRole('textbox').getAttribute('aria-describedby')).toMatch(/^extra /);
  });

  it('is not invalid and has no description without hint or error', () => {
    render(<TextField label="League name" />);
    const input = screen.getByRole('textbox');
    expect(input.hasAttribute('aria-describedby')).toBe(false);
    expect(input.hasAttribute('aria-invalid')).toBe(false);
  });

  it('uses the given id', () => {
    render(<TextField label="Email" id="email" type="email" />);
    expect(screen.getByLabelText('Email').id).toBe('email');
  });

  // A field the player just asked to type in gets the cursor, after the text already in it (#209).
  it('puts the cursor at the end of the field when asked', () => {
    render(<TextField label="Display name" defaultValue="Mo" focusOnMount />);
    const input = screen.getByRole<HTMLInputElement>('textbox');
    expect(document.activeElement).toBe(input);
    expect(input.selectionStart).toBe(2);
  });

  it('leaves focus alone by default', () => {
    render(<TextField label="League name" />);
    expect(document.activeElement).toBe(document.body);
  });
});
