import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { LeagueTabs } from './LeagueTabs.tsx';

afterEach(cleanup);

const current = (label: string) =>
  screen.getByRole('navigation', { name: label }).querySelector('[aria-current="page"]')
    ?.textContent;

const nextFrame = () =>
  act(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          resolve();
        });
      }),
  );

describe('LeagueTabs', () => {
  it('marks the page’s own tab when you open it directly', () => {
    render(<LeagueTabs poolId="direct" label="Direct" admin={false} active="everyone" />);
    expect(current('Direct')).toBe('Picks');
  });

  it('starts the next page on the tapped-from tab, then slides to its own', async () => {
    const table = render(<LeagueTabs poolId="sunday" label="Sunday" admin active="table" />);
    fireEvent.click(screen.getByRole('link', { name: 'Manage' }));
    table.unmount();

    render(<LeagueTabs poolId="sunday" label="Sunday" admin active="manage" />);
    expect(current('Sunday')).toBe('Table');
    await nextFrame();
    expect(current('Sunday')).toBe('Manage');
  });

  it('forgets the tap once used, so opening the page again starts on its own tab', async () => {
    const table = render(<LeagueTabs poolId="once" label="Once" admin={false} active="table" />);
    fireEvent.click(screen.getByRole('link', { name: 'Picks' }));
    table.unmount();
    render(<LeagueTabs poolId="once" label="Once" admin={false} active="everyone" />);
    await nextFrame();
    cleanup();

    render(<LeagueTabs poolId="once" label="Once" admin={false} active="everyone" />);
    expect(current('Once')).toBe('Picks');
  });

  it('doesn’t carry a tap into another league', () => {
    const table = render(<LeagueTabs poolId="first" label="First" admin={false} active="table" />);
    fireEvent.click(screen.getByRole('link', { name: 'Picks' }));
    table.unmount();

    render(<LeagueTabs poolId="second" label="Second" admin={false} active="everyone" />);
    expect(current('Second')).toBe('Picks');
  });
});
