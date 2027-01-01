import { fireEvent, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { Sheet } from './Sheet.tsx';

// jsdom has <dialog> but not showModal/close. These stand-ins only toggle `open` and fire the
// close event; real modal behaviour (inert page, Escape, focus return) is tested in the stories,
// which run in Chromium.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
});

describe('Sheet', () => {
  it('opens and closes the dialog with the open prop', () => {
    const { rerender } = render(
      <Sheet open={false} onClose={vi.fn()} title="Your leagues">
        <p>rows</p>
      </Sheet>,
    );
    const dialog = screen.getByRole('dialog', { hidden: true });
    expect(dialog.hasAttribute('open')).toBe(false);
    rerender(
      <Sheet open onClose={vi.fn()} title="Your leagues">
        <p>rows</p>
      </Sheet>,
    );
    expect(dialog.hasAttribute('open')).toBe(true);
  });

  it('is named by its title and described by its subtitle', () => {
    render(
      <Sheet open onClose={vi.fn()} title="Brentford v Newcastle" subtitle="Full time">
        <p>rows</p>
      </Sheet>,
    );
    const dialog = screen.getByRole('dialog', { name: 'Brentford v Newcastle' });
    expect(dialog.getAttribute('aria-describedby')).toBe(screen.getByText('Full time').id);
    expect(screen.getByRole('heading', { level: 2, name: 'Brentford v Newcastle' })).toBeTruthy();
  });

  it('shows the lead above the title', () => {
    render(
      <Sheet open onClose={vi.fn()} title="Scoring rules" lead={<p>Picks are private</p>}>
        <p>Rows</p>
      </Sheet>,
    );
    const lead = screen.getByText('Picks are private');
    const title = screen.getByRole('heading', { name: 'Scoring rules' });
    expect(lead.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('asks to close on a click on the backdrop, not on its content', () => {
    const onClose = vi.fn();
    render(
      <Sheet open onClose={onClose} title="Your leagues">
        <p>rows</p>
      </Sheet>,
    );
    fireEvent.click(screen.getByText('rows'));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('dialog'));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('asks to close on Escape and on other close requests, without closing itself', () => {
    const onClose = vi.fn();
    render(
      <Sheet open onClose={onClose} title="Your leagues">
        <p>rows</p>
      </Sheet>,
    );
    const dialog = screen.getByRole('dialog');
    fireEvent.keyDown(dialog, { key: 'Escape' });
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    expect(onClose).toHaveBeenCalledTimes(2);
    expect(dialog.hasAttribute('open')).toBe(true);
  });

  it('can be reached from the keyboard, so a long list can be scrolled', () => {
    render(
      <Sheet open onClose={vi.fn()} title="Arsenal 2 – 1 Chelsea">
        <p>rows</p>
      </Sheet>,
    );
    expect(screen.getByRole('dialog').tabIndex).toBe(0);
  });

  it('is centred on wide screens without an anchor, unless asked not to (#559)', () => {
    const { rerender } = render(
      <Sheet open onClose={vi.fn()} title="Arsenal 2 – 1 Chelsea">
        <p>rows</p>
      </Sheet>,
    );
    const dialog = screen.getByRole('dialog');
    expect(dialog.className).toMatch(/centred/);
    rerender(
      <Sheet open onClose={vi.fn()} title="Arsenal 2 – 1 Chelsea" centred={false}>
        <p>rows</p>
      </Sheet>,
    );
    expect(dialog.className).not.toMatch(/centred/);
  });

  it('has a cross that asks to close, only when wanted (#708)', () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <Sheet open onClose={onClose} title="Invite players" size="medium" closeButton>
        <p>link</p>
      </Sheet>,
    );
    expect(screen.getByRole('dialog').className).toMatch(/medium/);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledOnce();
    rerender(
      <Sheet open onClose={onClose} title="Invite players">
        <p>link</p>
      </Sheet>,
    );
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
  });

  it('names the trigger as its CSS anchor while mounted', () => {
    function Anchored() {
      const ref = useRef<HTMLButtonElement>(null);
      return (
        <>
          <button ref={ref} type="button">
            Sunday League
          </button>
          <Sheet open onClose={vi.fn()} title="Your leagues" anchorRef={ref}>
            <p>rows</p>
          </Sheet>
        </>
      );
    }
    const { unmount } = render(<Anchored />);
    const trigger = screen.getByRole('button', { name: 'Sunday League' });
    const name = trigger.style.getPropertyValue('anchor-name');
    expect(name).toMatch(/^--sheet-/);
    unmount();
  });
});
