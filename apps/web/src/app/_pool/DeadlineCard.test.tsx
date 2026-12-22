import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DeadlineCard } from './DeadlineCard.tsx';

const deadline = '2026-12-26T12:30:00.000Z';
const renderedAt = '2026-12-24T20:30:00.000Z';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(renderedAt));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const card = () => screen.getByRole('region', { name: 'Matchweek 17' });

describe('DeadlineCard', () => {
  it('shows when picks lock and the time left, to the second', () => {
    render(
      <DeadlineCard
        label="Matchweek 17"
        meta="Picks lock Sat 26 Dec, 12:30"
        deadline={deadline}
        renderedAt={renderedAt}
      />,
    );
    expect(card().textContent).toBe('Picks lock Sat 26 Dec, 12:301d 16h 00m 00s left');
  });

  it('ticks every second', () => {
    render(
      <DeadlineCard
        label="Matchweek 17"
        meta="Picks lock"
        deadline={deadline}
        renderedAt={renderedAt}
      />,
    );
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByText('1d 15h 59m 59s left')).toBeDefined();
    act(() => {
      vi.advanceTimersByTime(65_000);
    });
    expect(screen.getByText('1d 15h 58m 54s left')).toBeDefined();
  });

  it('stops at 0s once the deadline passes', () => {
    vi.setSystemTime(new Date('2026-12-26T12:29:58.000Z'));
    render(
      <DeadlineCard
        label="Matchweek 17"
        meta="Picks lock"
        deadline={deadline}
        renderedAt={renderedAt}
      />,
    );
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.getByText('0s left')).toBeDefined();
  });

  it('adds the last line only when there is one', () => {
    const { container, rerender } = render(
      <DeadlineCard
        label="Matchweek 17"
        meta="Picks lock"
        deadline={deadline}
        renderedAt={renderedAt}
      />,
    );
    expect(container.querySelectorAll('p')).toHaveLength(2);
    rerender(
      <DeadlineCard
        label="Matchweek 17"
        meta="Picks lock"
        deadline={deadline}
        renderedAt={renderedAt}
        line="8 of 10 in"
      />,
    );
    expect(screen.getByText('8 of 10 in')).toBeDefined();
  });
});
