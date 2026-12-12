import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { StatusBarStrip } from './StatusBarStrip.tsx';

describe('StatusBarStrip', () => {
  it('is a real element hidden from screen readers', () => {
    const { container } = render(<StatusBarStrip />);
    expect(container.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
  });
});
