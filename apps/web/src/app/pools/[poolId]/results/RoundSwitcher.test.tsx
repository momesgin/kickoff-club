import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { RoundSwitcher } from './RoundSwitcher.tsx';

afterEach(cleanup);

const props = {
  title: 'Matchweek 3',
  state: 'final',
  currentId: 'r3',
  rounds: [],
  roundLabel: 'Matchweek',
} as const;

describe('RoundSwitcher', () => {
  it('labels a round whose picks were imported (#45)', () => {
    render(<RoundSwitcher {...props} imported />);
    expect(screen.getByText('Finished')).toBeTruthy();
    expect(screen.getByText('Imported')).toBeTruthy();
  });

  it('shows no label for a round played in the app', () => {
    render(<RoundSwitcher {...props} />);
    expect(screen.queryByText('Imported')).toBeNull();
  });
});
