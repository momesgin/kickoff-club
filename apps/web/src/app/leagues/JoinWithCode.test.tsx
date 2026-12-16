import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { JoinWithCode } from './JoinWithCode.tsx';

vi.mock('./actions.ts', () => ({ openInviteAction: vi.fn() }));

afterEach(cleanup);

describe('JoinWithCode', () => {
  // The field opens on Your pools, not on a page of its own (#209).
  it('opens the field in place when the button is pressed', () => {
    render(<JoinWithCode />);
    const button = screen.getByRole('link', { name: 'Join with a link or code' });
    expect(button.getAttribute('href')).toBe('/leagues?join=1');
    expect(screen.queryByLabelText('Invite link or code')).toBeNull();

    fireEvent.click(button);

    const field = screen.getByLabelText('Invite link or code');
    expect(document.activeElement).toBe(field);
    expect(screen.getByRole('button', { name: 'Open invite' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Join with a link or code' })).toBeNull();
  });

  it('starts open, with the cursor in the field, when the page is opened that way', () => {
    render(<JoinWithCode open />);
    expect(document.activeElement).toBe(screen.getByLabelText('Invite link or code'));
  });
});
