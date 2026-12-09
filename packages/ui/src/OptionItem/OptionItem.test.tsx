import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { OptionItem } from './OptionItem.tsx';

describe('OptionItem', () => {
  it('is a button named by its label, then its description', () => {
    render(
      <OptionItem label="Void match" description="Nobody gets a point for it." onClick={vi.fn()} />,
    );
    expect(screen.getByRole('button', { name: /^Void match\s*Nobody gets a point/ })).toBeTruthy();
  });

  it('runs its action on click', () => {
    const onClick = vi.fn();
    render(<OptionItem label="Correct score" onClick={onClick} />);
    fireEvent.click(screen.getByRole('button', { name: 'Correct score' }));
    expect(onClick).toHaveBeenCalledOnce();
  });
});
