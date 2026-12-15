import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LiveRefresh } from './LiveRefresh.tsx';

const refresh = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-13T16:00:00Z') });
  refresh.mockClear();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('LiveRefresh', () => {
  it('reloads twice a minute while a round is live', () => {
    render(<LiveRefresh />);

    vi.advanceTimersByTime(60_000);
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it('waits for the next kickoff between match days, then reloads until the match is on (#435)', () => {
    const kickoff = new Date('2026-12-14T20:00:00Z').getTime();
    render(<LiveRefresh from={kickoff} />);

    vi.advanceTimersByTime(kickoff - Date.now() - 1);
    expect(refresh).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(refresh).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(30_000);
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it('reloads right away when the kickoff has passed but the feed hasn’t said so yet', () => {
    render(<LiveRefresh from={Date.now() - 60_000} />);

    vi.advanceTimersByTime(30_000);
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});
