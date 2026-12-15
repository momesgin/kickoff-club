import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { RoundTitle } from './RoundTitle.tsx';

describe('RoundTitle', () => {
  it('names the round as a heading, with its state', () => {
    render(<RoundTitle title="Matchweek 14" state="final" />);

    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Matchweek 14');
    expect(screen.getByText('Finished')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('links to the rounds either side, named for screen readers', () => {
    render(
      <RoundTitle
        title="Matchweek 14"
        state="live"
        previous={{ href: '/results/13', label: 'Matchweek 13' }}
        next={{ href: '/results/15', label: 'Matchweek 15' }}
      />,
    );

    expect(screen.getByRole('link', { name: 'Previous: Matchweek 13' }).getAttribute('href')).toBe(
      '/results/13',
    );
    expect(screen.getByRole('link', { name: 'Next: Matchweek 15' }).getAttribute('href')).toBe(
      '/results/15',
    );
    expect(screen.getByText('Live')).toBeTruthy();
  });

  it('shows what it is given next to the state badge', () => {
    render(
      <RoundTitle
        title="Matchweek 14"
        state="live"
        stateInfo={<button type="button">About live scores</button>}
      />,
    );

    expect(screen.getByText('Live').nextElementSibling?.textContent).toBe('About live scores');
  });

  it('says a round is in progress when no match is on but some are to come', () => {
    render(<RoundTitle title="Matchweek 14" state="ongoing" />);

    expect(screen.getByText('In progress')).toBeTruthy();
    expect(screen.queryByText('Live')).toBeNull();
  });

  it('leaves out an arrow at the first or last round', () => {
    render(
      <RoundTitle title="Matchweek 1" state="sealed" next={{ href: '/r/2', label: 'MW 2' }} />,
    );

    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(screen.getByText('Sealed')).toBeTruthy();
  });

  it('opens the list of rounds from the title, and says whether it is open', () => {
    const onOpen = vi.fn();
    const { rerender } = render(<RoundTitle title="Matchweek 14" state="final" onOpen={onOpen} />);
    const button = screen.getByRole('button', { name: 'Matchweek 14' });

    fireEvent.click(button);
    expect(onOpen).toHaveBeenCalledOnce();
    expect(button.getAttribute('aria-expanded')).toBe('false');

    rerender(<RoundTitle title="Matchweek 14" state="final" onOpen={onOpen} expanded />);
    expect(button.getAttribute('aria-expanded')).toBe('true');
  });

  it('takes a translated state label', () => {
    render(<RoundTitle title="Journée 14" state="final" stateLabel="Terminé" />);
    expect(screen.getByText('Terminé')).toBeTruthy();
  });
});
