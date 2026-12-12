import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { WhatsAppButton } from './WhatsAppButton.tsx';

describe('WhatsAppButton', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('is a button, not a link, so content blockers keep it on the page (#172)', () => {
    render(<WhatsAppButton url="https://wa.me/?text=hi" phone={false} />);
    expect(screen.getByRole('button', { name: 'WhatsApp' })).toBeTruthy();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('opens WhatsApp Web in a new tab on a computer', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    render(<WhatsAppButton url="https://wa.me/?text=hi" phone={false} />);
    fireEvent.click(screen.getByRole('button', { name: 'WhatsApp' }));
    expect(open).toHaveBeenCalledWith('https://wa.me/?text=hi', '_blank', 'noopener,noreferrer');
  });
});
