import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Switch } from './Switch.tsx';

describe('Switch', () => {
  it('is a named switch backed by a checkbox', () => {
    render(<Switch label="Reminders" />);
    const toggle = screen.getByRole<HTMLInputElement>('switch', { name: 'Reminders' });
    expect(toggle.type).toBe('checkbox');
    expect(toggle.checked).toBe(false);
  });

  it('toggles and reports changes', () => {
    const onChange = vi.fn();
    render(<Switch label="Reminders" onChange={onChange} />);
    const toggle = screen.getByRole<HTMLInputElement>('switch');
    fireEvent.click(toggle);
    expect(toggle.checked).toBe(true);
    expect(onChange).toHaveBeenCalledOnce();
  });

  it('keeps the name when the label is hidden', () => {
    render(<Switch label="Reminders" hideLabel />);
    expect(screen.getByRole('switch', { name: 'Reminders' })).toBeTruthy();
  });

  it('puts a description inside the label, so tapping it toggles too', () => {
    render(<Switch label="Receipt email" description="A copy of your picks" />);
    const toggle = screen.getByRole('switch', { name: /^Receipt email/ });
    fireEvent.click(screen.getByText('A copy of your picks'));
    expect((toggle as HTMLInputElement).checked).toBe(true);
  });
});
