import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { SettingsDisclosure } from './SettingsDisclosure.tsx';

describe('SettingsDisclosure', () => {
  it('shows the label, hint and value in the row', () => {
    render(
      <SettingsDisclosure label="Name" hint="Shown to every player" value="Sunday Picks">
        <p>Editor</p>
      </SettingsDisclosure>,
    );
    expect(screen.getByText('Name')).toBeTruthy();
    expect(screen.getByText('Shown to every player')).toBeTruthy();
    expect(screen.getByText('Sunday Picks')).toBeTruthy();
  });

  it('is closed until the row is pressed, then shows the editor', () => {
    const { container } = render(
      <SettingsDisclosure label="Name">
        <p>Editor</p>
      </SettingsDisclosure>,
    );
    const details = container.querySelector('details');
    expect(details?.open).toBe(false);
    fireEvent.click(screen.getByText('Name'));
    expect(details?.open).toBe(true);
  });

  it('can start open and joins a group', () => {
    const { container } = render(
      <SettingsDisclosure label="Prize note" group="settings" defaultOpen id="prize">
        <p>Editor</p>
      </SettingsDisclosure>,
    );
    const details = container.querySelector('details');
    expect(details?.open).toBe(true);
    expect(details?.getAttribute('name')).toBe('settings');
    expect(details?.id).toBe('prize');
  });

  // A change saved inside an open row renders the page again (#739).
  it('stays open when its value and content change', () => {
    const row = (value: string) => (
      <SettingsDisclosure label="Connected apps" value={value}>
        <p>{value}</p>
      </SettingsDisclosure>
    );
    const { container, rerender } = render(row('Claude'));
    fireEvent.click(screen.getByText('Connected apps'));
    rerender(row('None'));
    expect(container.querySelector('details')?.open).toBe(true);
    expect(screen.getAllByText('None')).toHaveLength(2);
  });
});
