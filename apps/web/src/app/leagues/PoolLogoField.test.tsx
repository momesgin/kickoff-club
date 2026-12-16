import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { PoolLogoField } from './PoolLogoField.tsx';

const drawn = new Blob(['logo'], { type: 'image/webp' });
const drawLogo = vi.fn((_file: Blob, _fit?: string) => Promise.resolve(drawn));
vi.mock('../../lib/pools/draw-logo.ts', () => ({
  drawLogo: (file: Blob, fit?: string) => drawLogo(file, fit),
}));

// jsdom has <dialog> but not showModal/close; these only toggle `open`. The real modal behaviour
// is covered by the Sheet stories in Chromium.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const fileInput = (container: HTMLElement) => {
  const input = container.querySelector('input[type="file"]');
  if (!(input instanceof HTMLInputElement)) throw new Error('No file input');
  return input;
};

describe('PoolLogoField', () => {
  it('shows the default trophy until an image is picked', () => {
    render(
      <PoolLogoField
        fallback="premier-league"
        defaultLabel="Premier League trophy (default)"
        onPick={vi.fn()}
        onRemove={vi.fn()}
      />,
    );
    expect(screen.getByText('Premier League trophy (default)')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Upload an image' })).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  // In a settings row the row already names the field and the logo (#239).
  it('inside a settings row, keeps the name for screen readers and drops the repeated lines', () => {
    render(
      <PoolLogoField
        fallback="premier-league"
        defaultLabel="Premier League trophy (default)"
        hint="Players see it next to the league name."
        inRow
        onPick={vi.fn()}
        onRemove={vi.fn()}
      />,
    );
    expect(screen.getByRole('group', { name: 'League image' })).toBeTruthy();
    expect(screen.queryByText('Premier League trophy (default)')).toBeNull();
    expect(screen.getByText('Players see it next to the league name.')).toBeTruthy();
  });

  it('draws a picked file into a square and hands it on', async () => {
    const onPick = vi.fn();
    const { container } = render(
      <PoolLogoField
        fallback="plain"
        defaultLabel="Trophy (default)"
        onPick={onPick}
        onRemove={vi.fn()}
      />,
    );
    const file = new File(['x'], 'ball.jpg', { type: 'image/jpeg' });
    fireEvent.change(fileInput(container), { target: { files: [file] } });
    await waitFor(() => {
      expect(onPick).toHaveBeenCalledWith(drawn);
    });
    expect(drawLogo).toHaveBeenCalledWith(file, 'cover');
  });

  it('opens a sheet to choose a new image or remove it once there is an image', () => {
    const onRemove = vi.fn();
    render(
      <PoolLogoField
        fallback="premier-league"
        defaultLabel="Premier League trophy (default)"
        src="blob:preview"
        onPick={vi.fn()}
        onRemove={onRemove}
      />,
    );
    expect(screen.getByText('Your image')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Change league image' }));
    const sheet = screen.getByRole('dialog', { name: 'League image' });
    expect(within(sheet).getByRole('button', { name: 'Choose a new image' })).toBeTruthy();
    fireEvent.click(within(sheet).getByRole('button', { name: /Remove image/u }));
    expect(onRemove).toHaveBeenCalled();
  });

  it('in a settings row, shows a change that is still to save', () => {
    render(
      <PoolLogoField
        fallback="premier-league"
        defaultLabel="Premier League trophy (default)"
        src="blob:preview"
        status="New image, not saved yet"
        inRow
        onPick={vi.fn()}
        onRemove={vi.fn()}
      />,
    );
    expect(screen.getByText('New image, not saved yet')).toBeTruthy();
  });

  it('says so when a file is not an image it can read', async () => {
    drawLogo.mockRejectedValueOnce(new Error('bad'));
    const { container } = render(
      <PoolLogoField
        fallback="plain"
        defaultLabel="Trophy (default)"
        onPick={vi.fn()}
        onRemove={vi.fn()}
      />,
    );
    fireEvent.change(fileInput(container), {
      target: { files: [new File(['x'], 'notes.txt', { type: 'text/plain' })] },
    });
    expect(await screen.findByText(/couldn’t be read as an image/u)).toBeTruthy();
  });
});
