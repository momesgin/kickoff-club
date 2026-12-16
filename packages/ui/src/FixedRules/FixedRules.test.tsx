import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { FixedRules } from './FixedRules.tsx';

describe('FixedRules', () => {
  it('shows the note and each rule as a term and its value', () => {
    render(
      <FixedRules
        note="Same for every league"
        rules={[
          { label: 'Missed pick', value: 'No pick before the deadline scores 0 points.' },
          { label: 'Deadline', value: 'First kickoff of each Matchweek' },
        ]}
      />,
    );
    expect(screen.getByText('Same for every league')).toBeTruthy();
    const terms = screen.getAllByRole('term').map((term) => term.textContent);
    expect(terms).toEqual(['Missed pick', 'Deadline']);
    expect(screen.getAllByRole('definition')[1]?.textContent).toBe(
      'First kickoff of each Matchweek',
    );
  });

  it('has nothing to press, so nobody tries to edit it', () => {
    render(<FixedRules note="Locked" rules={[{ label: 'Picks', value: 'Home or Away' }]} />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
  });
});
