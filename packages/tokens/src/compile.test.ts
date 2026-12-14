// @vitest-environment node
import { readFile } from 'node:fs/promises';

import { format, resolveConfig } from 'prettier';
import { describe, expect, it } from 'vitest';

import { compileCss, compileTs, cssName, rem } from './compile.ts';
import { dark, light } from './generated/tokens.ts';

import type { TokenFile } from './compile.ts';

const fixture: TokenFile = {
  core: {
    color: {
      gray: {
        0: { $type: 'color', $value: '#FFFFFF' },
        925: { $type: 'color', $value: '#17171C' },
      },
    },
    space: { 4: { $type: 'spacing', $value: '4' }, 0: { $type: 'spacing', $value: '0' } },
    radius: { md: { $type: 'borderRadius', $value: '10' } },
    font: {
      family: { body: { $type: 'fontFamilies', $value: 'Inter' } },
      size: { 11: { $type: 'fontSizes', $value: '11' } },
      weight: { semibold: { $type: 'fontWeights', $value: '600' } },
    },
    text: {
      overline: {
        $type: 'typography',
        $value: {
          fontFamily: '{font.family.body}',
          fontSize: '{font.size.11}',
          fontWeight: '{font.weight.semibold}',
          lineHeight: '1.3',
          letterSpacing: '0.66',
          textCase: 'uppercase',
        },
      },
    },
  },
  'mode/light': { text: { primary: { $type: 'color', $value: '{color.gray.925}' } } },
  'mode/dark': { text: { primary: { $type: 'color', $value: '{color.gray.0}' } } },
};

describe('units', () => {
  it('converts px to rem against a 16px root', () => {
    expect(rem(4)).toBe('0.25rem');
    expect(rem(15)).toBe('0.9375rem');
    expect(rem(0)).toBe('0');
  });

  it('names semantic colours with a color- prefix, once', () => {
    expect(cssName({ path: 'bg.page', type: 'color' })).toBe('--color-bg-page');
    expect(cssName({ path: 'color.gray.50', type: 'color' })).toBe('--color-gray-50');
    expect(cssName({ path: 'space.4', type: 'spacing' })).toBe('--space-4');
  });
});

describe('compileCss', () => {
  const css = compileCss(fixture);

  it('puts spacing and font sizes in rem, radii in px', () => {
    expect(css).toContain('--space-4: 0.25rem;');
    expect(css).toContain('--space-0: 0;');
    expect(css).toContain('--font-size-11: 0.6875rem;');
    expect(css).toContain('--radius-md: 10px;');
  });

  it('turns a text style into a font shorthand plus em letter spacing', () => {
    expect(css).toContain('--text-overline: 600 0.6875rem/1.3 var(--font-family-body);');
    expect(css).toContain('--text-overline-letter-spacing: 0.06em;');
    expect(css).toContain('--text-overline-text-transform: uppercase;');
  });

  it('keeps references as var() and switches them per theme', () => {
    expect(css).toMatch(/:root \{[^}]*--color-text-primary: var\(--color-gray-925\);/);
    expect(css).toMatch(
      /:root\[data-theme='dark'\] \{[^}]*--color-text-primary: var\(--color-gray-0\);/,
    );
    expect(css).toMatch(
      /@media \(prefers-color-scheme: dark\) \{\s*:root:not\(\[data-theme='light'\]\) \{[^}]*--color-text-primary: var\(--color-gray-0\);/,
    );
  });

  it('lets the page load the web font, with system fonts as fallback', () => {
    expect(css).toContain("--font-family-body: var(--font-body, 'Inter'), system-ui, sans-serif;");
  });

  it('turns a drop shadow into box-shadow, resolving its colour per theme', () => {
    const withShadow: TokenFile = {
      ...fixture,
      'mode/light': {
        shadow: {
          overlay: {
            $type: 'boxShadow',
            $value: { x: '0', y: '8', blur: '24', spread: '0', color: '#00000029' },
          },
        },
      },
      'mode/dark': {
        shadow: {
          overlay: {
            $type: 'boxShadow',
            $value: { x: '0', y: '8', blur: '24', spread: '0', color: '{color.gray.925}' },
          },
        },
      },
    };
    const shadowCss = compileCss(withShadow);
    expect(shadowCss).toMatch(/:root \{[^}]*--shadow-overlay: 0 8px 24px 0 #00000029;/);
    expect(shadowCss).toMatch(
      /:root\[data-theme='dark'\] \{[^}]*--shadow-overlay: 0 8px 24px 0 #17171c;/,
    );
    expect(compileTs(withShadow)).not.toContain('shadow');
  });

  it('fails loudly on a broken reference', () => {
    const broken: TokenFile = {
      ...fixture,
      'mode/light': { text: { primary: { $type: 'color', $value: '{color.gray.999}' } } },
    };
    expect(() => compileCss(broken)).toThrow('Unknown token reference {color.gray.999}');
  });
});

describe('compileTs', () => {
  it('resolves raw values for code that cannot use CSS', () => {
    const ts = compileTs(fixture);
    expect(ts).toContain('"925": "#17171c"');
    expect(ts).toMatch(/export const dark = \{\s*"textPrimary": "#ffffff"/);
    expect(ts).toContain('"letterSpacingEm": 0.06');
  });
});

describe('generated files', () => {
  // Fails when someone edits tokens.json without running `pnpm --filter @kickoff/tokens generate`,
  // or edits the generated files by hand.
  it.each([
    ['tokens.css', compileCss],
    ['tokens.ts', compileTs],
  ] as const)('%s matches tokens.json', async (name, compile) => {
    const root = new URL('../', import.meta.url);
    const file = JSON.parse(await readFile(new URL('tokens.json', root), 'utf8')) as TokenFile;
    const path = new URL(`src/generated/${name}`, root);
    const expected = await format(compile(file), {
      ...(await resolveConfig(path)),
      filepath: path.pathname,
    });
    expect(await readFile(path, 'utf8')).toBe(expected);
  });
});

describe('choice cards', () => {
  it('outline the chosen card in lime in dark mode and keep light mode as it was (#165)', () => {
    expect(dark.choiceSelectedBorder).toBe(dark.accentBrand);
    expect(dark.accentPicked).toBe(dark.accentBrand);
    expect(light.choiceSelectedBorder).toBe(light.borderStrong);
    expect(light.accentPicked).toBe(light.textPrimary);
  });
});

describe('tokens.json', () => {
  // iOS Safari zooms the whole page into a field whose text is under 16px, and the page then
  // scrolls sideways (#156). Fields use text.input, so it must never drop below 16.
  it('keeps the field text at 16px or more', async () => {
    const file = JSON.parse(await readFile(new URL('../tokens.json', import.meta.url), 'utf8')) as {
      core: { text: { input: { $value: { fontSize: string } } } };
    };
    const size = /^\{font\.size\.(\d+)\}$/.exec(file.core.text.input.$value.fontSize)?.[1];
    expect(Number(size)).toBeGreaterThanOrEqual(16);
  });
});

describe('picked team box', () => {
  it('is a raised grey card with a lime edge in dark mode and stays black in light mode (#338)', () => {
    expect(light.pickBoxBg).toBe(light.accentPicked);
    expect(light.pickBoxEdge).toBe(light.pickBoxBg);
    expect(dark.pickBoxEdge).toBe(dark.accentBrand);
    expect(dark.pickBoxBg).not.toBe(dark.accentPicked);
    expect(dark.pickBoxBg).not.toBe(dark.bgSunken);
  });
});
