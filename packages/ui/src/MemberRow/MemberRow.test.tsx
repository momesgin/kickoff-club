import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { MemberRow } from './MemberRow.tsx';

describe('MemberRow', () => {
  it.each([
    ['co-admin', 'Co-admin'],
    ['placeholder', 'Imported'],
    ['left', 'Left'],
  ] as const)('labels a %s with a badge', (kind, label) => {
    render(<MemberRow name="Kaveh" meta="Joined" kind={kind} />);
    expect(screen.getByText(label)).toBeTruthy();
  });

  it('shows no badge for a plain player', () => {
    render(<MemberRow name="Ali" meta="Joined 22 Aug" />);
    for (const label of ['Co-admin', 'Imported', 'Left']) {
      expect(screen.queryByText(label)).toBeNull();
    }
  });

  it('names the options button after the member', () => {
    const onOptions = vi.fn();
    render(<MemberRow name="Ali" meta="Joined" onOptions={onOptions} />);
    fireEvent.click(screen.getByRole('button', { name: 'Options for Ali' }));
    expect(onOptions).toHaveBeenCalledOnce();
  });

  it('has no options button when the viewer cannot manage members', () => {
    render(<MemberRow name="Ali" meta="Joined" />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('marks your own row', () => {
    render(<MemberRow name="Mo" meta="Admin" you />);
    expect(screen.getByText('(you)')).toBeTruthy();
  });
});
