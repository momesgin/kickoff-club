import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { HowItWorks } from './HowItWorks.tsx';

describe('HowItWorks', () => {
  it('explains the game in three steps, in order', () => {
    render(<HowItWorks />);
    const aside = screen.getByRole('complementary', { name: 'How it works' });
    const steps = within(aside).getAllByRole('listitem');
    expect(steps.map((step) => step.textContent)).toEqual([
      expect.stringContaining('Pick every match'),
      expect.stringContaining('Sealed until kickoff'),
      expect.stringContaining('Win the season'),
    ]);
  });
});
