import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Avatar } from './Avatar.tsx';
import { initials } from './initials.ts';

describe('initials', () => {
  it.each([
    ['Mo', 'MO'],
    ['Sal Toosi', 'ST'],
    ['ali a', 'AA'],
    ['  Mary-Jane   Watson Parker ', 'MW'],
    ['Élodie Ørsted', 'ÉØ'],
    ['A', 'A'],
    ['', '?'],
    ['   ', '?'],
  ])('%j → %s', (name, expected) => {
    expect(initials(name)).toBe(expected);
  });

  it('keeps an emoji whole instead of splitting it', () => {
    expect(initials('⚽ Killa')).toBe('⚽K');
  });

  it('keeps a letter with a combining accent whole', () => {
    expect(initials('émile')).toBe('ÉM');
  });
});

describe('Avatar', () => {
  it('shows the initials and hides them from screen readers by default', () => {
    const { container } = render(<Avatar name="Sal Toosi" />);
    const avatar = container.firstElementChild;
    expect(avatar?.textContent).toBe('ST');
    expect(avatar?.getAttribute('aria-hidden')).toBe('true');
  });

  it('can be announced by the full name', () => {
    render(<Avatar name="Sal Toosi" labelled />);
    expect(screen.getByRole('img', { name: 'Sal Toosi' })).toBeTruthy();
  });

  it('stays decorative when asked to announce a blank name', () => {
    const { container } = render(<Avatar name="  " labelled />);
    expect(container.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
    expect(container.firstElementChild?.hasAttribute('aria-label')).toBe(false);
  });

  it('marks your own avatar and sets the size', () => {
    const { container } = render(<Avatar name="Mo" you size="lg" />);
    const classes = container.firstElementChild?.getAttribute('class') ?? '';
    expect(classes).toMatch(/you/);
    expect(classes).toMatch(/lg/);
  });
});
