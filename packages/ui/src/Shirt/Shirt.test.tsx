import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { contrast, kitOutline, luminance } from './kit-contrast.ts';
import { Shirt } from './Shirt.tsx';

describe('kit contrast', () => {
  it('measures luminance and contrast the WCAG way', () => {
    expect(luminance('#000000')).toBe(0);
    expect(luminance('#ffffff')).toBe(1);
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21);
    expect(contrast('#777777', '#777777')).toBe(1);
  });

  it('rejects colours that are not #rrggbb', () => {
    expect(() => luminance('red')).toThrow(/#rrggbb/);
  });

  it('outlines a white kit in the light theme only', () => {
    expect(kitOutline('#ffffff')).toEqual({ light: true, dark: false });
  });

  it('outlines very dark kits (black, claret) in the dark theme only', () => {
    expect(kitOutline('#241f20')).toEqual({ light: false, dark: true });
    expect(kitOutline('#670e36')).toEqual({ light: false, dark: true });
  });

  it('judges kits on the picked box against black (light) and raised grey (dark)', () => {
    expect(kitOutline('#241f20', 'picked')).toEqual({ light: true, dark: true });
    expect(kitOutline('#003399', 'picked')).toEqual({ light: false, dark: true });
    expect(kitOutline('#ffffff', 'picked')).toEqual({ light: false, dark: false });
    expect(kitOutline('#c8ff00', 'picked')).toEqual({ light: false, dark: false });
  });

  it('leaves strong colours alone in both themes', () => {
    expect(kitOutline('#ef0107')).toEqual({ light: false, dark: false });
    expect(kitOutline('#fdb913')).toEqual({ light: false, dark: false });
  });
});

describe('Shirt', () => {
  it('fills the shirt with the kit colour', () => {
    const { container } = render(<Shirt colour="#ef0107" />);
    expect(container.querySelector('svg')?.style.getPropertyValue('--kit-colour')).toBe('#ef0107');
  });

  it('is decorative unless labelled', () => {
    const { container } = render(<Shirt colour="#ef0107" />);
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    render(<Shirt colour="#034694" label="Chelsea" />);
    expect(screen.getByRole('img', { name: 'Chelsea' })).toBeTruthy();
  });

  it('picks the outline per theme automatically, or as forced', () => {
    const cls = (ui: React.ReactElement) =>
      render(ui).container.querySelector('svg')?.getAttribute('class') ?? '';
    expect(cls(<Shirt colour="#ffffff" />)).toMatch(/outlineOnLight/);
    expect(cls(<Shirt colour="#241f20" />)).toMatch(/outlineOnDark/);
    expect(cls(<Shirt colour="#ef0107" outline />)).toMatch(/outline\b|_outline_/);
    expect(cls(<Shirt colour="#ffffff" outline={false} />)).not.toMatch(/outlineOn/);
  });

  it("shows the league's logo in place of the shirt when there is one", () => {
    const { container } = render(<Shirt colour="#ef0107" logo="/logo.webp" label="Arsenal" />);
    const logo = screen.getByRole('img', { name: 'Arsenal' });
    expect(logo.tagName).toBe('IMG');
    expect(logo.getAttribute('src')).toBe('/logo.webp');
    expect(container.querySelector('svg')).toBeNull();
  });

  it('keeps an unlabelled logo out of the reading order, like the shirt', () => {
    const { container } = render(<Shirt colour="#ef0107" logo="/logo.webp" />);
    expect(container.querySelector('img')?.getAttribute('alt')).toBe('');
  });
});
