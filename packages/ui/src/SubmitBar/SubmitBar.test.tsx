import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { SubmitBar } from './SubmitBar.tsx';

const base = { title: 'Matchweek 15', detail: 'Saved · Locks in 1d 16h', total: 10 };

/** The bar's parts, by state: saved, pending or todo. */
const parts = (container: HTMLElement) =>
  [...container.querySelectorAll('[aria-hidden="true"] > span')].map((part) => {
    if (part.className.includes('saved')) return 'saved';
    if (part.className.includes('pending')) return 'pending';
    return 'todo';
  });

const count = (list: string[], state: string) => list.filter((p) => p === state).length;

describe('SubmitBar', () => {
  it('counts saved picks in a live region, with no button', () => {
    render(<SubmitBar {...base} picked={6} saved={6} />);
    expect(screen.getByRole('status').textContent).toBe('6 of 10 saved');
    expect(screen.getByText('Saved · Locks in 1d 16h')).toBeDefined();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('fills one part of the bar per saved pick, and shows picks still saving', () => {
    const { container } = render(<SubmitBar {...base} picked={7} saved={6} />);
    const list = parts(container);
    expect(list).toHaveLength(10);
    expect(list.slice(0, 6).every((p) => p === 'saved')).toBe(true);
    expect(list[6]).toBe('pending');
    expect(count(list, 'todo')).toBe(3);
  });

  it('hides the bar from screen readers, as the count says the same', () => {
    const { container } = render(<SubmitBar {...base} picked={3} saved={3} />);
    expect(container.querySelector('[aria-hidden="true"]')).not.toBeNull();
  });

  it('says every pick is saved only once the server holds them all', () => {
    const { rerender, container } = render(<SubmitBar {...base} picked={10} saved={9} />);
    expect(screen.getByRole('status').textContent).toBe('9 of 10 saved');

    rerender(<SubmitBar {...base} picked={10} saved={10} allSaved />);
    expect(screen.getByRole('status').textContent).toBe('All 10 saved');
    expect(screen.getByRole('status').className).toMatch(/done/);
    // The check sits in its circle (#546).
    expect(screen.getByRole('status').querySelector('svg')?.parentElement?.className).toMatch(
      /checkCircle/,
    );
    expect(count(parts(container), 'saved')).toBe(10);
  });

  it('colours the count and the unsaved parts while some aren’t saved', () => {
    const { container } = render(
      <SubmitBar {...base} detail="1 pick not saved yet" picked={10} saved={9} tone="warning" />,
    );
    expect(screen.getByRole('status').textContent).toBe('9 of 10 saved');
    expect(screen.getByRole('status').className).toMatch(/warning/);
    expect(screen.getByText('1 pick not saved yet').className).toMatch(/warning/);
    const pending = container.querySelectorAll('[aria-hidden="true"] > span')[9];
    expect(pending?.className).toMatch(/pending/);
    expect(pending?.className).toMatch(/warning/);
  });

  it('after the deadline, shows only the picks that were saved in time', () => {
    const { container } = render(
      <SubmitBar {...base} detail="Locked at 15:00" picked={9} saved={8} tone="danger" locked />,
    );
    expect(screen.getByRole('status').textContent).toBe('8 of 10 saved');
    expect(screen.getByRole('status').className).not.toMatch(/danger/);
    expect(count(parts(container), 'pending')).toBe(0);
  });

  it('does not count past the total or call an empty matchweek saved', () => {
    const { rerender, container } = render(
      <SubmitBar {...base} picked={12} saved={12} total={10} locked />,
    );
    expect(screen.getByRole('status').textContent).toBe('10 of 10 saved');
    rerender(<SubmitBar {...base} picked={0} total={0} allSaved />);
    expect(screen.getByRole('status').textContent).toBe('0 of 0 saved');
    expect(container.querySelector('[aria-hidden="true"]')).toBeNull();
  });

  it('can name the list under it with a heading', () => {
    render(<SubmitBar {...base} titleAs="h2" picked={0} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Matchweek 15' })).toBeDefined();
  });

  it('takes translated labels', () => {
    const { rerender } = render(
      <SubmitBar
        {...base}
        picked={3}
        saved={3}
        savedLabel={(saved, total) => `${String(saved)} de ${String(total)}`}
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
