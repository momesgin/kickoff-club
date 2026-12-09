import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Skeleton } from './Skeleton.tsx';

describe('Skeleton', () => {
  it('is hidden from screen readers', () => {
    const { container } = render(<Skeleton />);
    expect(container.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
  });

  it('takes a width', () => {
    const { container } = render(<Skeleton width="60%" />);
    const shape = container.firstElementChild as HTMLElement | null;
    expect(shape?.style.getPropertyValue('--width')).toBe('60%');
  });
});
