import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { AssistantButton } from './AssistantButton.tsx';

vi.mock('./actions.ts', () => ({ applyChangeAction: vi.fn() }));

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
  // jsdom has no matchMedia: answer like a phone, with no fine pointer.
  window.matchMedia = (query: string) => ({ matches: false, media: query }) as MediaQueryList;
});

afterEach(cleanup);

describe('AssistantButton', () => {
  // jsdom has no view transitions, so this is the path those browsers take: no morph, same result.
  it('opens the assistant and closes it again', () => {
    render(<AssistantButton poolId="pool-1" poolName="Emad league" />);
    const button = screen.getByRole('button', { name: 'League assistant' });

    fireEvent.click(button);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('dialog', { name: 'League assistant' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
