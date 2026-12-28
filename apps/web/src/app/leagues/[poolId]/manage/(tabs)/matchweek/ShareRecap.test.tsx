import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { makeRecapFile } from '../../../../../../lib/recap/draw.ts';
import { ShareRecap } from './ShareRecap.tsx';

import type { RecapPicture } from '../../../../../../lib/recap/view.ts';

vi.mock('../../../../../../lib/recap/draw.ts', () => ({ makeRecapFile: vi.fn() }));

const picture: RecapPicture = {
  league: 'Office Picks',
  round: 'Matchweek 17',
  winnerLabel: 'Round winner',
  winners: ['Sara'],
  points: '14 points',
  rows: [{ place: '1', name: 'Sara', roundPoints: '+14', total: '120', winner: true }],
};
const file = new File(['png'], 'kickoff-club-matchweek-17.png', { type: 'image/png' });
const share = vi.fn<(data: ShareData) => Promise<void>>();

/** What the phone's browser offers: jsdom has no share menu of its own. */
const setSharing = (works: boolean) => {
  Object.assign(navigator, { share, canShare: works ? () => true : undefined });
};

beforeEach(() => {
  // jsdom has no blob addresses, and no dialogs.
  URL.createObjectURL = vi.fn(() => 'blob:recap');
  URL.revokeObjectURL = vi.fn();
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
  };
  vi.mocked(makeRecapFile).mockResolvedValue(file);
  share.mockResolvedValue();
  setSharing(true);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const openPreview = () => {
  render(<ShareRecap picture={picture} />);
  fireEvent.click(screen.getByRole('button', { name: 'Share recap' }));
};

describe('ShareRecap', () => {
  it('says the matchweek is finished, and shares nothing before the preview', () => {
    render(<ShareRecap picture={picture} />);

    expect(screen.getByRole('heading', { name: 'Matchweek 17 is finished' })).toBeTruthy();
    expect(screen.queryByRole('img')).toBeNull();
    expect(makeRecapFile).not.toHaveBeenCalled();
  });

  it('shows the picture, then opens the share menu with it', async () => {
    openPreview();

    const image = await screen.findByRole('img', { name: /Round winner: Sara, 14 points/u });
    expect(image.getAttribute('src')).toBe('blob:recap');
    expect(share).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    expect(share).toHaveBeenCalledWith({ files: [file] });
  });

  it('saves the picture where files can’t be shared', async () => {
    setSharing(false);
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    openPreview();

    fireEvent.click(await screen.findByRole('button', { name: 'Save picture' }));
    expect(click).toHaveBeenCalledOnce();
    expect(share).not.toHaveBeenCalled();
  });

  it('says nothing when the share menu is closed', async () => {
    share.mockRejectedValue(new DOMException('closed', 'AbortError'));
    openPreview();
    await screen.findByRole('img');

    fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    await waitFor(() => {
      expect(share).toHaveBeenCalled();
    });
    expect(screen.queryByText(/didn’t work/u)).toBeNull();
    expect(screen.getByRole('button', { name: 'Share' })).toBeTruthy();
  });

  it('offers to save it when sharing fails', async () => {
    share.mockRejectedValue(new DOMException('no', 'NotAllowedError'));
    openPreview();
    await screen.findByRole('img');

    fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    expect(await screen.findByText(/Sharing didn’t work here/u)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save picture' })).toBeTruthy();
  });

  it('says so when the picture can’t be drawn', async () => {
    vi.mocked(makeRecapFile).mockRejectedValue(new Error('No canvas'));
    openPreview();

    expect(await screen.findByText(/The picture didn’t load/u)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Share' })).toBeNull();
  });
});
