import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { FormBars } from './FormBars.tsx';

const bars = (container: HTMLElement) => [
  ...container.querySelectorAll<HTMLElement>('[aria-hidden="true"] > span'),
];

describe('FormBars', () => {
  it('draws one bar per week, sized out of the maximum', () => {
    const { container } = render(<FormBars points={[9, 7, 8, 6, 10]} />);
    expect(bars(container).map((bar) => bar.style.getPropertyValue('--fill'))).toEqual([
      '0.9',
      '0.7',
      '0.8',
      '0.6',
      '1',
    ]);
  });

  it('marks good weeks strong (80% of max by default) and missed weeks empty', () => {
    const { container } = render(<FormBars points={[8, 7, null]} />);
    const [good, ok, missed] = bars(container);
    expect(good?.className).toMatch(/strong/);
    expect(ok?.className).toMatch(/muted/);
    expect(missed?.className).toMatch(/empty/);
  });

  it('takes another scale, e.g. 3 points for a win', () => {
    const { container } = render(<FormBars points={[21, 30]} max={30} strongFrom={27} />);
    const [first, second] = bars(container);
    expect(first?.style.getPropertyValue('--fill')).toBe('0.7');
    expect(second?.className).toMatch(/strong/);
  });

  it('clamps odd values instead of overflowing', () => {
    const { container } = render(<FormBars points={[12, -1]} />);
    expect(bars(container).map((bar) => bar.style.getPropertyValue('--fill'))).toEqual(['1', '0']);
  });

  it('reads the numbers to screen readers', () => {
    const { container } = render(<FormBars points={[9, null, 4]} label="Last 5" />);
    expect(container.textContent).toBe('Last 5: 9, missed, 4');
  });
});
