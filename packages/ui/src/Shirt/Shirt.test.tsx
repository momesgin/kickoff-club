import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
  GLOW_CONTRAST_ON_DARK,
  colourDistance,
  contrast,
  kitGlow,
  kitOutline,
  lab,
  labToHex,
  liveGlow,
  luminance,
} from './kit-contrast.ts';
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

describe('kit glow', () => {
  it('turns Lab values back into the same colour', () => {
    for (const hex of ['#670e36', '#003399', '#fdb913', '#ffffff', '#000000']) {
      expect(labToHex(lab(hex))).toBe(hex);
    }
  });

  it('keeps bright kits as they are in both themes', () => {
    expect(kitGlow('#db0007')).toEqual({ light: '#db0007', dark: '#db0007' });
    expect(kitGlow('#fdb913')).toEqual({ light: '#fdb913', dark: '#fdb913' });
  });

  it('lifts very dark kits on the dark card, keeping their colour (#501)', () => {
    const dark = '#1e1e24';
    for (const kit of ['#670e36', '#003399', '#034694']) {
      const glow = kitGlow(kit);
      expect(glow.light).toBe(kit);
      expect(glow.dark).toBeDefined();
      const lifted = glow.dark ?? kit;
      expect(contrast(lifted, dark)).toBeGreaterThanOrEqual(GLOW_CONTRAST_ON_DARK);
      expect(luminance(lifted)).toBeGreaterThan(luminance(kit));
      expect(colourDistance(lifted, kit)).toBeLessThan(25);
    }
  });

  it('gives no glow to black kits on dark and white kits on light', () => {
    expect(kitGlow('#241f20')).toEqual({ light: '#241f20', dark: undefined });
    expect(kitGlow('#ffffff')).toEqual({ light: undefined, dark: '#ffffff' });
  });

  it('gives every kit a see-through live colour in both themes, also black and white ones', () => {
    for (const kit of ['#db0007', '#241f20', '#ffffff', '#034694']) {
      const { light, dark } = liveGlow(kit);
      expect(light).toMatch(/^#[0-9a-f]{8}$/);
      expect(dark).toMatch(/^#[0-9a-f]{8}$/);
    }
  });

  it('makes the live colour fainter for pale kits, so white text stays easy to read', () => {
    const alpha = (kit: string) => Number.parseInt(liveGlow(kit).dark.slice(7), 16);
    expect(alpha('#fdb913')).toBeLessThan(alpha('#db0007'));
    expect(alpha('#ffffff')).toBeLessThan(alpha('#fdb913'));
    expect(alpha('#ffffff')).toBeGreaterThan(0);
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
