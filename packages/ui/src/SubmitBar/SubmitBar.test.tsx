import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { SubmitBar } from './SubmitBar.tsx';

const base = { title: 'Matchweek 15', detail: 'Saved · Locks in 1d 16h', total: 10 };

describe('SubmitBar', () => {
  it('counts picks in a live region, with no button', () => {
    render(<SubmitBar {...base} picked={6} />);
    expect(screen.getByRole('status').textContent).toBe('6 of 10 picked');
    expect(screen.getByText('Saved · Locks in 1d 16h')).toBeDefined();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('counts each kind of league on its own line (#468)', () => {
    const counts = [
      { label: 'Local League', picked: 4 },
      { label: 'EPL scores', picked: 12 },
    ];
    const { rerender } = render(<SubmitBar {...base} picked={4} counts={counts} />);
    expect(screen.getByRole('status').textContent).toBe('Local League 4 of 10EPL scores 10 of 10');

    rerender(<SubmitBar {...base} picked={4} counts={counts.slice(0, 1)} />);
    expect(screen.getByRole('status').textContent).toBe('4 of 10 picked');

    rerender(<SubmitBar {...base} picked={10} counts={counts} allSaved />);
    expect(screen.getByRole('status').textContent).toBe('All 10 saved');
  });

  it('says every pick is saved only once the server holds them all', () => {
    const { rerender } = render(<SubmitBar {...base} picked={10} saved={9} />);
    expect(screen.getByRole('status').textContent).toBe('10 of 10 picked');

    rerender(<SubmitBar {...base} picked={10} saved={10} allSaved />);
    expect(screen.getByRole('status').textContent).toBe('All 10 saved');
    expect(screen.getByRole('status').className).toMatch(/done/);
  });

  it('counts saved picks in the warning colour while some aren’t saved', () => {
    render(
      <SubmitBar {...base} detail="1 pick not saved yet" picked={10} saved={9} tone="warning" />,
    );
    expect(screen.getByRole('status').textContent).toBe('9 of 10 saved');
    expect(screen.getByRole('status').className).toMatch(/warning/);
    expect(screen.getByText('1 pick not saved yet').className).toMatch(/warning/);
  });

  it('keeps the plain count after the deadline', () => {
    render(
      <SubmitBar {...base} detail="Locked at 15:00" picked={9} saved={9} tone="danger" locked />,
    );
    expect(screen.getByRole('status').textContent).toBe('9 of 10 picked');
  });

  it('does not count past the total or call an empty matchweek saved', () => {
    const { rerender } = render(<SubmitBar {...base} picked={12} total={10} locked />);
    expect(screen.getByRole('status').textContent).toBe('10 of 10 picked');
    rerender(<SubmitBar {...base} picked={0} total={0} allSaved />);
    expect(screen.getByRole('status').textContent).toBe('0 of 0 picked');
  });

  it('takes translated labels', () => {
    const { rerender } = render(
      <SubmitBar
        {...base}
        picked={3}
        countLabel={(picked, total) => `${String(picked)} de ${String(total)}`}
      />,
    );
    expect(screen.getByRole('status').textContent).toBe('3 de 10');
    rerender(
      <SubmitBar
        {...base}
        picked={10}
        saved={10}
        allSaved
        allSavedLabel={(total) => `Los ${String(total)} guardados`}
      />,
    );
    expect(screen.getByRole('status').textContent).toBe('Los 10 guardados');
  });
});
