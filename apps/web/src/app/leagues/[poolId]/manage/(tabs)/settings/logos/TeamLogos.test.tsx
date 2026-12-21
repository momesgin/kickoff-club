import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { TeamLogos } from './TeamLogos.tsx';

const drawn = new Blob(['logo'], { type: 'image/webp' });
vi.mock('../../../../../../../lib/pools/draw-logo.ts', () => ({
  drawLogo: () => Promise.resolve(drawn),
}));

// jsdom has no object URLs.
beforeAll(() => {
  URL.createObjectURL = () => 'blob:preview';
  URL.revokeObjectURL = () => undefined;
});

afterEach(cleanup);

const teams = [
  { id: 't1', name: 'Arsenal', shortName: 'Arsenal', code: 'ARS', colour: '#ef0107' },
  {
    id: 't2',
    name: 'Chelsea',
    shortName: 'Chelsea',
    code: 'CHE',
    colour: '#034694',
    logo: '/logo.webp',
  },
];

const setup = () => {
  const save = vi.fn((_form: FormData) => Promise.resolve({ saved: 1 }));
  const { container } = render(
    <TeamLogos teams={teams} save={save} remove={vi.fn()} removeAll={vi.fn()} />,
  );
  // The first input takes many files; the second is for one team.
  const input = container.querySelectorAll('input[type="file"]')[1];
  if (!(input instanceof HTMLInputElement)) throw new Error('No file input');
  const pick = async (button: string) => {
    fireEvent.click(screen.getByRole('button', { name: button }));
    fireEvent.change(input, {
      target: { files: [new File(['x'], 'logo.png', { type: 'image/png' })] },
    });
    await screen.findByText('New image, not saved yet');
  };
  return { save, pick };
};

describe('TeamLogos', () => {
  it('keeps a picked team image as a preview until Save', async () => {
    const { save, pick } = setup();
    await pick('Change Chelsea’s image');
    expect(save).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Add Arsenal’s image' })).toHaveProperty(
      'disabled',
      true,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Save Chelsea’s new image' }));
    await waitFor(() => {
      expect(save).toHaveBeenCalledTimes(1);
    });
    expect(save.mock.calls[0]?.[0].get('logo:t2')).toBeInstanceOf(Blob);
    await waitFor(() => {
      expect(screen.queryByText('New image, not saved yet')).toBeNull();
    });
  });

  it('drops the picked image on Cancel', async () => {
    const { save, pick } = setup();
    await pick('Add Arsenal’s image');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel Arsenal’s new image' }));
    expect(screen.queryByText('New image, not saved yet')).toBeNull();
    expect(save).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Add Arsenal’s image' })).toBeTruthy();
  });

  it('says where the images show: this league, or every league', () => {
    const props = { teams, save: vi.fn(), remove: vi.fn(), removeAll: vi.fn() };
    render(<TeamLogos {...props} />);
    expect(screen.getByText(/Only players in this league see them/)).toBeTruthy();
    cleanup();
    render(<TeamLogos {...props} everyLeague />);
    expect(screen.getByText(/in every league\. The images stay for next season/)).toBeTruthy();
    expect(screen.queryByText(/Only players in this league see them/)).toBeNull();
  });
});
