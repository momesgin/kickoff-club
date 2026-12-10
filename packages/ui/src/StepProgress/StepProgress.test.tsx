import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { StepProgress } from './StepProgress.tsx';

describe('StepProgress', () => {
  it('says where you are in words', () => {
    render(<StepProgress step={2} total={4} label="Name and prize" />);
    expect(screen.getByText('Step 2 of 4 · Name and prize')).toBeTruthy();
  });

  it('fills one bar per step done, hidden from screen readers', () => {
    const { container } = render(<StepProgress step={3} total={4} label="Rules" />);
    const bars = container.querySelector('ol');
    expect(bars?.getAttribute('aria-hidden')).toBe('true');
    expect(bars?.children).toHaveLength(4);
  });
});
