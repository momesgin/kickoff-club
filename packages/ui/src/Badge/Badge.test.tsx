import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Badge } from './Badge.tsx';

describe('Badge', () => {
  it('shows its label as text', () => {
    render(<Badge>FT</Badge>);
    expect(screen.getByText('FT').tagName).toBe('SPAN');
  });

  it('is neutral by default', () => {
    render(<Badge>FT</Badge>);
    expect(screen.getByText('FT').className).toMatch(/neutral/);
  });

  it('applies the kind and passes other props through', () => {
    render(
      <Badge kind="danger" title="No pick made" className="extra">
        Missed
      </Badge>,
    );
    const badge = screen.getByText('Missed');
    expect(badge.className).toMatch(/danger/);
    expect(badge.className).toMatch(/extra/);
    expect(badge.getAttribute('title')).toBe('No pick made');
  });
});
