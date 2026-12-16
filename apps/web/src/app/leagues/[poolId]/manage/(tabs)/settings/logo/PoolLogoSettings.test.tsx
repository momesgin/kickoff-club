import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { PoolLogoSettings } from './PoolLogoSettings.tsx';

const drawn = new Blob(['logo'], { type: 'image/webp' });
vi.mock('../../../../../../../lib/pools/draw-logo.ts', () => ({
  drawLogo: () => Promise.resolve(drawn),
}));

// jsdom has <dialog> but not showModal/close, and no object URLs.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
  URL.createObjectURL = () => 'blob:preview';
  URL.revokeObjectURL = () => undefined;
});

afterEach(cleanup);

const renderInRow = (props: { src?: string }) => {
  const save = vi.fn((_form: FormData) => Promise.resolve(null));
  const reset = vi.fn(() => Promise.resolve(null));
  const { container } = render(
    <details open>
      <summary>League image</summary>
      <PoolLogoSettings
        fallback="premier-league"
        defaultLabel="Premier League trophy (default)"
        save={save}
        reset={reset}
        {...props}
      />
    </details>,
  );
  const details = container.querySelector('details');
  if (!details) throw new Error('No row');
  return { save, reset, details, container };
};

describe('PoolLogoSettings', () => {
  it('keeps a picked image as a preview until Save', async () => {
    const { save, details, container } = renderInRow({});
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    const input = container.querySelector('input[type="file"]');
    if (!(input instanceof HTMLInputElement)) throw new Error('No file input');
    fireEvent.change(input, {
      target: { files: [new File(['x'], 'ball.jpg', { type: 'image/jpeg' })] },
    });
    expect(await screen.findByText('New image, not saved yet')).toBeTruthy();
    expect(save).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => {
      expect(save).toHaveBeenCalled();
    });
    expect(save.mock.calls[0]?.[0].get('logo')).toBeInstanceOf(Blob);
    await waitFor(() => {
      expect(details.open).toBe(false);
    });
  });

  it('removes the image only on Save, and Cancel keeps it', async () => {
    const { reset, details } = renderInRow({ src: '/logo.webp' });
    fireEvent.click(screen.getByRole('button', { name: 'Change league image' }));
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: /Remove image/u }),
    );
    expect(screen.getByText('Back to the trophy, not saved yet')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(details.open).toBe(false);
    expect(reset).not.toHaveBeenCalled();
    expect(screen.queryByText('Back to the trophy, not saved yet')).toBeNull();

    details.open = true;
    fireEvent.click(screen.getByRole('button', { name: 'Change league image' }));
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: /Remove image/u }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => {
      expect(reset).toHaveBeenCalled();
    });
  });
});
