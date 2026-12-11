import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Stepper } from './Stepper.tsx';

describe('Stepper', () => {
  it('is a group named by its label, with named buttons', () => {
    render(<Stepper label="Wolves" value={1} onChange={vi.fn()} />);
    expect(screen.getByRole('group', { name: 'Wolves' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Decrease Wolves' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Increase Wolves' })).toBeTruthy();
  });

  it('steps by one', () => {
    const onChange = vi.fn();
    render(<Stepper label="Wolves" value={1} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Increase Wolves' }));
    fireEvent.click(screen.getByRole('button', { name: 'Decrease Wolves' }));
    expect(onChange.mock.calls).toEqual([[2], [0]]);
  });

  it('cannot go past min or max', () => {
    render(<Stepper label="Wolves" value={0} max={0} onChange={vi.fn()} />);
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Decrease Wolves' }).disabled,
    ).toBe(true);
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Increase Wolves' }).disabled,
    ).toBe(true);
  });

  it('announces the value politely', () => {
    render(<Stepper label="Wolves" value={3} onChange={vi.fn()} />);
    const output = screen.getByRole('status');
    expect(output.textContent).toBe('3');
    expect(output.getAttribute('aria-live')).toBe('polite');
  });

  it('keeps the same names in the row layout', () => {
    render(<Stepper label="Points" layout="row" value={1} onChange={vi.fn()} />);
    expect(screen.getByRole('group', { name: 'Points' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Increase Points' })).toBeTruthy();
  });
});
