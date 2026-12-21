import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { readReturnPath } from '../../lib/routes/return-path.ts';
import { ReturnPathTracker } from './ReturnPathTracker.tsx';

const pathname = { current: '/' };
vi.mock('next/navigation', () => ({ usePathname: () => pathname.current }));

beforeEach(() => {
  window.sessionStorage.clear();
});
afterEach(cleanup);

describe('ReturnPathTracker', () => {
  it('remembers the page outside Profile, and keeps it while the player is on Profile', () => {
    pathname.current = '/leagues/abc/table';
    const { rerender } = render(<ReturnPathTracker />);
    pathname.current = '/profile';
    rerender(<ReturnPathTracker />);

    expect(readReturnPath(window.sessionStorage)).toBe('/leagues/abc/table');
  });
});
