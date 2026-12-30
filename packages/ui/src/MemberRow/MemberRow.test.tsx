import { fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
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

  it('says whether the options are open and hands over its button, to anchor them to (#681)', () => {
    const ref = createRef<HTMLButtonElement>();
    const row = { name: 'Ali', meta: 'Joined', onOptions: vi.fn(), optionsRef: ref };
    const { rerender } = render(<MemberRow {...row} optionsOpen={false} />);
    const button = screen.getByRole('button', { name: 'Options for Ali' });
    expect(ref.current).toBe(button);
    expect(button.getAttribute('aria-expanded')).toBe('false');
    rerender(<MemberRow {...row} optionsOpen />);
    expect(button.getAttribute('aria-expanded')).toBe('true');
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
