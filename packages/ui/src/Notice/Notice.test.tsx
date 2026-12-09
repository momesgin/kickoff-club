import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Notice } from './Notice.tsx';

describe('Notice', () => {
  it('interrupts for a live failure', () => {
    render(
      <Notice kind="danger" live>
        Not sent
      </Notice>,
    );
    expect(screen.getByRole('alert').textContent).toContain('Not sent');
  });

  it('waits its turn for other live notices', () => {
    render(
      <Notice kind="warning" live>
        Postponed
      </Notice>,
    );
    expect(screen.getByRole('status')).toBeTruthy();
  });

  it('is plain text when part of the page', () => {
    render(<Notice>Encrypted</Notice>);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('can be dismissed', () => {
    const onDismiss = vi.fn();
    render(<Notice onDismiss={onDismiss}>Encrypted</Notice>);
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(onDismiss).toHaveBeenCalledOnce();
  });
});
