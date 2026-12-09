import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Divider } from './Divider.tsx';

describe('Divider', () => {
  it('is a plain separator without a label', () => {
    render(<Divider />);
    expect(screen.getByRole('separator')).toBeTruthy();
  });

  it('shows a label between decorative lines', () => {
    const { container } = render(<Divider label="Sat 13 Dec · 15:00" />);
    expect(screen.getByText('Sat 13 Dec · 15:00').tagName).toBe('P');
    expect(container.querySelectorAll('[aria-hidden="true"]')).toHaveLength(2);
    expect(screen.queryByRole('separator')).toBeNull();
  });

  it('renders the label as a heading when asked', () => {
    render(<Divider label="Sun 14 Dec · 14:00" as="h2" />);
    expect(screen.getByRole('heading', { level: 2, name: 'Sun 14 Dec · 14:00' })).toBeTruthy();
  });
});
