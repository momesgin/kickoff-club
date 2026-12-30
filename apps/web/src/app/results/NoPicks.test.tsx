import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { NoPicks } from './NoPicks.tsx';

afterEach(cleanup);

describe('NoPicks', () => {
  it('has no link, since the round is past its deadline', () => {
    render(<NoPicks text="You made no picks this matchweek." />);

    expect(screen.getByText('You made no picks this matchweek.')).toBeTruthy();
    expect(screen.queryByRole('link')).toBeNull();
  });
});
