import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { StatCard } from './StatCard.tsx';

describe('StatCard', () => {
  it('puts the label before the value for screen readers', () => {
    const { container } = render(<StatCard value="1st" label="Your rank" />);
    expect(screen.getByRole('term').textContent).toBe('Your rank');
    expect(screen.getByRole('definition').textContent).toBe('1st');
    expect(container.textContent).toBe('Your rank1st');
  });
});
