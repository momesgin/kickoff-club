import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ThemeSwitcher } from './ThemeSwitcher.tsx';

const noop = () => Promise.resolve();

describe('ThemeSwitcher', () => {
  afterEach(cleanup);

  it('offers System, Light and Dark as named buttons in a labelled group', () => {
    render(<ThemeSwitcher current="system" action={noop} />);

    expect(screen.getByRole('form', { name: 'Theme' })).toBeDefined();
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual([
      'System',
      'Light',
      'Dark',
    ]);
  });

  it('marks only the current theme as pressed', () => {
    render(<ThemeSwitcher current="dark" action={noop} />);

    const pressed = screen
      .getAllByRole('button')
      .filter((b) => b.getAttribute('aria-pressed') === 'true');
    expect(pressed.map((b) => b.textContent)).toEqual(['Dark']);
  });

  it('submits the chosen theme as the "theme" field', () => {
    render(<ThemeSwitcher current="light" action={noop} />);

    const dark = screen.getByRole('button', { name: 'Dark' });
    expect(dark.getAttribute('type')).toBe('submit');
    expect(dark.getAttribute('name')).toBe('theme');
    expect(dark.getAttribute('value')).toBe('dark');
  });
});
