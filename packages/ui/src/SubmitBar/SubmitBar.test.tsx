import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { SubmitBar } from './SubmitBar.tsx';

const base = { title: 'Matchweek 15', deadline: 'Locks in 1d 16h', total: 10 };

describe('SubmitBar', () => {
  it('counts picks in a live region until every match has one', () => {
    render(<SubmitBar {...base} picked={6} />);
    expect(screen.getByRole('status').textContent).toBe('6 of 10 picked');
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('turns into a submit button when complete', () => {
    const onSubmit = vi.fn();
    render(<SubmitBar {...base} picked={10} onSubmit={onSubmit} />);
    const button = screen.getByRole('button', { name: 'Submit picks' });
    expect(button.getAttribute('type')).toBe('submit');
    fireEvent.click(button);
    expect(onSubmit).toHaveBeenCalledOnce();
  });

  it('never offers to submit after the deadline', () => {
    render(<SubmitBar {...base} picked={10} locked />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByRole('status').textContent).toBe('10 of 10 picked');
  });

  it('does not count past the total or submit an empty matchweek', () => {
    const { rerender } = render(<SubmitBar {...base} picked={12} total={10} locked />);
    expect(screen.getByRole('status').textContent).toBe('10 of 10 picked');
    rerender(<SubmitBar {...base} picked={0} total={0} />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('shows the button as busy while submitting', () => {
    render(<SubmitBar {...base} picked={10} submitting />);
    expect(screen.getByRole('button').getAttribute('aria-busy')).toBe('true');
  });

  it('can show the button turned off, and then ignores clicks', () => {
    const onSubmit = vi.fn();
    render(
      <SubmitBar
        {...base}
        picked={10}
        submitLabel="Update picks"
        submitDisabled
        onSubmit={onSubmit}
      />,
    );
    const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Update picks' });
    expect(button.disabled).toBe(true);
    fireEvent.click(button);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('takes translated labels', () => {
    render(
      <SubmitBar
        {...base}
        picked={3}
        countLabel={(picked, total) => `${String(picked)} de ${String(total)}`}
      />,
    );
    expect(screen.getByRole('status').textContent).toBe('3 de 10');
  });
});
