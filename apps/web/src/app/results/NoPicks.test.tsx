import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { NoPicks } from './NoPicks.tsx';

afterEach(cleanup);

describe('NoPicks', () => {
  it('links to My picks while a round is open', () => {
    render(<NoPicks note={{ text: 'You joined after this matchweek.', canPick: true }} />);

    expect(screen.getByText('You joined after this matchweek.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Go to My picks' }).getAttribute('href')).toBe(
      '/picks',
    );
  });

  it('has no link when there is nothing to pick', () => {
    render(<NoPicks note={{ text: 'You made no picks this matchweek.', canPick: false }} />);

    expect(screen.queryByRole('link')).toBeNull();
  });
});
