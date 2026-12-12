import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Icon } from './Icon.tsx';
import { iconNames, icons } from './icons.ts';

describe('Icon', () => {
  it('is hidden from screen readers when it has no label', () => {
    const { container } = render(<Icon name="check" />);
    const svg = container.querySelector('svg');
    expect(svg?.getAttribute('aria-hidden')).toBe('true');
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('is announced by its label when it has one', () => {
    render(<Icon name="lock" label="Locked" />);
    expect(screen.getByRole('img', { name: 'Locked' })).toBeTruthy();
  });

  it('draws outline icons with the text colour as stroke', () => {
    const { container } = render(<Icon name="close" />);
    const path = container.querySelector('path');
    expect(path?.getAttribute('stroke')).toBe('currentColor');
    expect(path?.getAttribute('fill')).toBe('none');
  });

  it('draws solid icons with the text colour as fill', () => {
    const { container } = render(<Icon name="more-vertical" />);
    expect(container.querySelector('path')?.getAttribute('fill')).toBe('currentColor');
  });

  it('keeps a brand mark on its own grid', () => {
    const { container: brand } = render(<Icon name="whatsapp" />);
    const { container: plain } = render(<Icon name="mail" />);
    expect(brand.querySelector('svg')?.getAttribute('viewBox')).toBe('-3 -3 30 30');
    expect(brand.querySelector('path')?.getAttribute('fill')).toBe('currentColor');
    expect(plain.querySelector('svg')?.getAttribute('viewBox')).toBe('0 0 20 20');
  });

  // Google's sign-in branding asks for its own four-colour "G" (#287).
  it('draws the Google "G" in its own colours', () => {
    const { container } = render(<Icon name="google" />);
    const fills = [...container.querySelectorAll('path')].map((path) => path.getAttribute('fill'));
    expect(fills).toEqual(['#fff', '#ea4335', '#4285f4', '#fbbc05', '#34a853']);
  });

  it('adds the small size class only when asked', () => {
    const { container: md } = render(<Icon name="plus" />);
    const { container: sm } = render(<Icon name="plus" size="sm" />);
    expect(md.querySelector('svg')?.getAttribute('class')).not.toContain('sm');
    expect(sm.querySelector('svg')?.getAttribute('class')).toContain('sm');
  });

  it('lists every icon in the library', () => {
    expect(iconNames).toHaveLength(Object.keys(icons).length);
    expect(iconNames).toContain('chevron-right');
  });
});
