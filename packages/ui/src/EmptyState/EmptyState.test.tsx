import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { EmptyState } from './EmptyState.tsx';

describe('EmptyState', () => {
  it('has a heading, a sentence and an optional action', () => {
    render(
      <EmptyState
        heading="No leagues yet"
        body="Create one."
        headingLevel={3}
        action={<button type="button">Create a league</button>}
      />,
    );
    expect(screen.getByRole('heading', { level: 3, name: 'No leagues yet' })).toBeTruthy();
    expect(screen.getByText('Create one.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Create a league' })).toBeTruthy();
  });
});
