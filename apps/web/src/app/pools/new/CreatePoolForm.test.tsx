import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CreatePoolForm } from './CreatePoolForm.tsx';

vi.mock('./actions.ts', () => ({ createPoolAction: vi.fn() }));

afterEach(cleanup);

const seasons = [
  {
    seasonId: 'pl-2026',
    competitionName: 'Premier League',
    roundLabel: 'Matchweek',
    detail: '2026/27 · 20 teams · 380 matches',
  },
];

describe('CreatePoolForm', () => {
  // An example shows what a good entry looks like; the label stays above it (#163).
  it('shows an example in each name and prize field', () => {
    render(<CreatePoolForm seasons={seasons} userName="Mo" />);
    fireEvent.click(screen.getByRole('radio', { name: /Premier League/u }));
    fireEvent.click(screen.getByRole('button', { name: /Next/u }));

    const field = screen.getByLabelText('Pool name');
    expect(field.getAttribute('placeholder')).toBe('Sunday League');
    expect(screen.getByLabelText('Short description (optional)').getAttribute('placeholder')).toBe(
      'Friends from the Sunday game',
    );
    expect(screen.getByLabelText('Prize note (optional)').getAttribute('placeholder')).toBe(
      'Winner buys the first round',
    );
  });
});
