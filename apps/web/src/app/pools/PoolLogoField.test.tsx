import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PoolLogoField } from './PoolLogoField.tsx';

const drawn = new Blob(['logo'], { type: 'image/webp' });
const drawLogo = vi.fn((_file: Blob, _fit?: string) => Promise.resolve(drawn));
vi.mock('../../lib/pools/draw-logo.ts', () => ({
  drawLogo: (file: Blob, fit?: string) => drawLogo(file, fit),
}));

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
  it('shows the default trophy until a picture is picked', () => {
    render(
      <PoolLogoField
        fallback="premier-league"
        defaultLabel="Premier League trophy (default)"
        onPick={vi.fn()}
        onReset={vi.fn()}
      />,
    );
    expect(screen.getByText('Premier League trophy (default)')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Upload a picture' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Use the trophy' })).toBeNull();
  });

  // In a settings row the row already names the field and the logo (#239).
  it('inside a settings row, keeps the name for screen readers and drops the repeated lines', () => {
    render(
      <PoolLogoField
        fallback="premier-league"
        defaultLabel="Premier League trophy (default)"
        hint="Players see it next to the pool name."
        inRow
        onPick={vi.fn()}
        onReset={vi.fn()}
      />,
    );
    expect(screen.getByRole('group', { name: 'Pool logo' })).toBeTruthy();
    expect(screen.queryByText('Premier League trophy (default)')).toBeNull();
    expect(screen.getByText('Players see it next to the pool name.')).toBeTruthy();
  });

  it('draws a picked file into a square and hands it on', async () => {
    const onPick = vi.fn();
    const { container } = render(
      <PoolLogoField
        fallback="plain"
        defaultLabel="Trophy (default)"
        onPick={onPick}
        onReset={vi.fn()}
      />,
    );
    const file = new File(['x'], 'ball.jpg', { type: 'image/jpeg' });
    fireEvent.change(fileInput(container), { target: { files: [file] } });
    await waitFor(() => {
      expect(onPick).toHaveBeenCalledWith(drawn);
    });
    expect(drawLogo).toHaveBeenCalledWith(file, 'cover');
  });

  it('offers Change and Use the trophy once there is a picture', () => {
    const onReset = vi.fn();
    render(
      <PoolLogoField
        fallback="premier-league"
        defaultLabel="Premier League trophy (default)"
        src="blob:preview"
        onPick={vi.fn()}
        onReset={onReset}
      />,
    );
    expect(screen.getByText('Your picture')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Change' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Use the trophy' }));
    expect(onReset).toHaveBeenCalled();
  });

  it('says so when a file is not a picture it can read', async () => {
    drawLogo.mockRejectedValueOnce(new Error('bad'));
    const { container } = render(
      <PoolLogoField
        fallback="plain"
        defaultLabel="Trophy (default)"
        onPick={vi.fn()}
        onReset={vi.fn()}
      />,
    );
    fireEvent.change(fileInput(container), {
      target: { files: [new File(['x'], 'notes.txt', { type: 'text/plain' })] },
    });
    expect(await screen.findByText(/couldn’t be read as a picture/u)).toBeTruthy();
  });
});
