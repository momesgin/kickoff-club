import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ActionRow } from './ActionRow.tsx';

describe('ActionRow', () => {
  it('shows the player and their actions', () => {
    render(
      <ActionRow
        name="Sara K"
        detail="New player"
        actions={
          <button type="button" aria-label="Approve Sara K">
            Approve
          </button>
        }
      />,
    );
    expect(screen.getByText('New player')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Approve Sara K' })).toBeTruthy();
  });
});
