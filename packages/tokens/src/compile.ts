/**
 * Turns the Penpot token file (Tokens Studio format: a `core` set plus `mode/light` and
 * `mode/dark`) into CSS custom properties and TypeScript constants. Pure functions, no I/O;
 * `scripts/generate.ts` reads and writes the files.
 */

/** Browsers' default root font size. rem values are px / 16. */
const rootFontSize = 16;

type TokenType =
  | 'color'
  | 'spacing'
  | 'sizing'
  | 'borderRadius'
  | 'borderWidth'
  | 'opacity'
  | 'fontFamilies'
  | 'fontWeights'
  | 'fontSizes'
  | 'typography'
  | 'boxShadow';

interface RawToken {
  readonly $type: TokenType;
  readonly $value: string | Readonly<Record<string, string>>;
  readonly $description?: string;
}

interface TokenGroup {
  readonly [key: string]: TokenGroup | RawToken;
}

export interface TokenFile {
  readonly core: TokenGroup;
  readonly 'mode/light': TokenGroup;
  readonly 'mode/dark': TokenGroup;
}

interface Token {
  /** Dotted path, e.g. `color.gray.50` or `action.primary.bg`. */
  readonly path: string;
  readonly type: TokenType;
  readonly value: RawToken['$value'];
}

const isToken = (node: TokenGroup | RawToken): node is RawToken => '$value' in node;

/** Every token in a set, depth first, in file order. */
export const flatten = (group: TokenGroup, prefix = ''): Token[] =>
  Object.entries(group)
    .filter(([key]) => !key.startsWith('$'))
    .flatMap(([key, node]) => {
      const path = prefix ? `${prefix}.${key}` : key;
      return isToken(node) ? [{ path, type: node.$type, value: node.$value }] : flatten(node, path);
    });

const reference = /^\{([^}]+)\}$/;

/** Follows `{other.token}` references until it reaches a literal. */
const resolve = (
  value: string,
  lookup: ReadonlyMap<string, Token>,
  seen: string[] = [],
): string => {
  const match = reference.exec(value);
  if (!match?.[1]) return value;
  const target = match[1];
  if (seen.includes(target))
    throw new Error(`Circular token reference: ${[...seen, target].join(' → ')}`);
  const token = lookup.get(target);
  if (!token) throw new Error(`Unknown token reference {${target}}`);
  if (typeof token.value !== 'string') throw new Error(`{${target}} is not a single value`);
  return resolve(token.value, lookup, [...seen, target]);
};

const number = (value: string, path: string): number => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) throw new Error(`${path}: expected a number, got "${value}"`);
  return parsed;
};

const round = (value: number) => Number(value.toFixed(4));

export const rem = (px: number): string =>
  px === 0 ? '0' : `${String(round(px / rootFontSize))}rem`;

const fontStacks: Readonly<Record<string, string>> = {
  // `--font-display` / `--font-body` are filled in by whoever loads the web fonts (next/font in
  // the app, the Storybook preview), so the self-hosted file wins and system fonts are the fallback.
  display: "var(--font-display, 'Space Grotesk'), system-ui, sans-serif",
  body: "var(--font-body, 'Inter'), system-ui, sans-serif",
};

/** CSS variable name for a token path: `action.primary.bg` → `--color-action-primary-bg`. */
export const cssName = (token: Pick<Token, 'path' | 'type'>): string => {
  const name = token.path.replaceAll('.', '-');
  // Primitive colours already start with "color."; semantic colours (bg.page) get the prefix.
  return token.type === 'color' && !name.startsWith('color-') ? `--color-${name}` : `--${name}`;
};

/** The CSS value of a single-value token, with the units from docs/design-tokens.md. */
const cssValue = (token: Token, lookup: ReadonlyMap<string, Token>): string => {
  if (token.type === 'boxShadow') return shadow(token, lookup);
  if (typeof token.value !== 'string') throw new Error(`${token.path}: expected a single value`);
  const ref = reference.exec(token.value)?.[1];
  // Keep references as var() so the relationship (bg.page = gray.50) stays visible in devtools.
  if (ref) {
    const target = lookup.get(ref);
    if (!target) throw new Error(`Unknown token reference {${ref}}`);
    return `var(${cssName(target)})`;
  }
  const raw = token.value;
  switch (token.type) {
    case 'color':
      return raw.toLowerCase();
    case 'spacing':
    case 'sizing':
    case 'fontSizes':
      return rem(number(raw, token.path));
    case 'borderRadius':
    case 'borderWidth':
      return `${String(number(raw, token.path))}px`;
    case 'opacity':
    case 'fontWeights':
      return String(number(raw, token.path));
    case 'fontFamilies': {
      const key = token.path.split('.').at(-1) ?? '';
      return fontStacks[key] ?? `'${raw}', sans-serif`;
    }
    case 'typography':
      throw new Error(`${token.path}: typography is compiled separately`);
  }
};

/**
 * A Tokens Studio drop shadow (`{ x, y, blur, spread, color }`, lengths in px) as a CSS
 * `box-shadow`. The colour may reference a colour token.
 */
const shadow = (token: Token, lookup: ReadonlyMap<string, Token>): string => {
  const fields = token.value;
  if (typeof fields === 'string') throw new Error(`${token.path}: expected a shadow object`);
  const field = (name: string): string => {
    const raw = fields[name];
    if (raw === undefined) throw new Error(`${token.path}: missing ${name}`);
    return raw;
  };
  const length = (name: string) => {
    const px = number(resolve(field(name), lookup), token.path);
    return px === 0 ? '0' : `${String(px)}px`;
  };
  const colour = resolve(field('color'), lookup).toLowerCase();
  return [length('x'), length('y'), length('blur'), length('spread'), colour].join(' ');
};

interface TextStyle {
  /** The font family token, e.g. `font.family.body`. */
  readonly family: string;
  readonly fontSizePx: number;
  readonly fontWeight: number;
  readonly lineHeight: number;
  /** Penpot stores letter spacing in px at the style's own size; CSS gets em so it scales. */
  readonly letterSpacingEm: number;
  readonly textTransform: 'none' | 'uppercase';
}

const textStyle = (token: Token, lookup: ReadonlyMap<string, Token>): TextStyle => {
  const fields = token.value;
  if (typeof fields === 'string') throw new Error(`${token.path}: expected a typography object`);
  const field = (name: string): string => {
    const raw = fields[name];
    if (raw === undefined) throw new Error(`${token.path}: missing ${name}`);
    return raw;
  };
  const family = reference.exec(field('fontFamily'))?.[1];
  if (!family) throw new Error(`${token.path}: fontFamily must reference a font.family token`);
  const fontSizePx = number(resolve(field('fontSize'), lookup), token.path);
  return {
    family,
    fontSizePx,
    fontWeight: number(resolve(field('fontWeight'), lookup), token.path),
    lineHeight: number(resolve(field('lineHeight'), lookup), token.path),
    letterSpacingEm: round(
      number(resolve(field('letterSpacing'), lookup), token.path) / fontSizePx,
    ),
    textTransform: fields['textCase'] === 'uppercase' ? 'uppercase' : 'none',
  };
};

const textStyleVars = (token: Token, style: TextStyle): string[] => {
  const name = `--${token.path.replaceAll('.', '-')}`;
  return [
    // Shorthand for `font: var(--text-body)`; letter spacing and case can't go in `font`.
    `${name}: ${String(style.fontWeight)} ${rem(style.fontSizePx)}/${String(style.lineHeight)} var(--${style.family.replaceAll('.', '-')});`,
    `${name}-letter-spacing: ${String(style.letterSpacingEm)}em;`,
    // Only styles with a case of their own get the variable: the rest would all say `none` (#139).
    ...(style.textTransform === 'none' ? [] : [`${name}-text-transform: ${style.textTransform};`]),
  ];
};

const lookupOf = (...sets: Token[][]) => new Map(sets.flat().map((token) => [token.path, token]));

const indent = (lines: string[], depth: number) =>
  lines.map((line) => `${'  '.repeat(depth)}${line}`);

/** The stylesheet: core tokens and light colours on :root, dark colours by attribute or device. */
export const compileCss = (file: TokenFile): string => {
  const core = flatten(file.core);
  const light = flatten(file['mode/light']);
  const dark = flatten(file['mode/dark']);
  const lightLookup = lookupOf(core, light);
  const darkLookup = lookupOf(core, dark);

  const coreLines = core.flatMap((token) =>
    token.type === 'typography'
      ? textStyleVars(token, textStyle(token, lightLookup))
      : [`${cssName(token)}: ${cssValue(token, lightLookup)};`],
  );
  const modeLines = (tokens: Token[], lookup: ReadonlyMap<string, Token>) =>
    tokens.map((token) => `${cssName(token)}: ${cssValue(token, lookup)};`);
  const darkBlock = ['color-scheme: dark;', ...modeLines(dark, darkLookup)];

  return [
    '/* Generated from tokens.json by `pnpm --filter @kickoff/tokens generate`. Do not edit. */',
    '',
    ':root {',
    ...indent(['color-scheme: light;', ...coreLines, ...modeLines(light, lightLookup)], 1),
    '}',
    '',
    '/* Dark: chosen explicitly, or "system" (no data-theme) on a device set to dark. */',
    '@media (prefers-color-scheme: dark) {',
    "  :root:not([data-theme='light']) {",
    ...indent(darkBlock, 2),
    '  }',
    '}',
    '',
    ":root[data-theme='dark'] {",
    ...indent(darkBlock, 1),
    '}',
    '',
  ].join('\n');
};

/** `{ 'gray.50': x }` → `{ gray: { 50: x } }`, so code reads `palette.gray[50]`. */
const nest = (flat: Record<string, unknown>) => {
  const out: Record<string, Record<string, unknown>> = {};
  for (const [path, value] of Object.entries(flat)) {
    const [hue = path, step = ''] = path.split('.');
    (out[hue] ??= {})[step] = value;
  }
  return out;
};

const camel = (path: string) =>
  path.replace(/[.-](\w)/g, (_, letter: string) => letter.toUpperCase());

/** Raw values for code that can't use CSS variables: emails, charts, the MCP server. */
export const compileTs = (file: TokenFile): string => {
  const core = flatten(file.core);
  const lookup = lookupOf(core);
  const group = (prefix: string, convert: (value: string, path: string) => string | number) =>
    Object.fromEntries(
      core
        .filter((token) => token.path.startsWith(`${prefix}.`))
        .map((token) => [
          token.path.slice(prefix.length + 1),
          convert(resolve(token.value as string, lookup), token.path),
        ]),
    );
  const colours = (set: Token[]) => {
    const setLookup = lookupOf(core, set);
    return Object.fromEntries(
      set
        .filter((token) => token.type === 'color')
        .map((token) => [
          camel(token.path),
          resolve(token.value as string, setLookup).toLowerCase(),
        ]),
    );
  };
  const textStyles = Object.fromEntries(
    core
      .filter((token) => token.type === 'typography')
      .map((token) => {
        const { family, ...style } = textStyle(token, lookup);
        return [
          camel(token.path.slice('text.'.length)),
          { fontFamily: resolve(`{${family}}`, lookup), ...style },
        ];
      }),
  );
  const toNumber = (value: string, path: string) => number(value, path);
  const sections: [string, string, unknown][] = [
    [
      'palette',
      'Primitive colours. Prefer the semantic `light` / `dark` colours.',
      nest(group('color', (value) => value.toLowerCase())),
    ],
    ['light', 'Semantic colours in the light theme.', colours(flatten(file['mode/light']))],
    ['dark', 'Semantic colours in the dark theme.', colours(flatten(file['mode/dark']))],
    ['space', 'Spacing scale in px.', group('space', toNumber)],
    ['radius', 'Corner radii in px.', group('radius', toNumber)],
    ['size', 'Fixed sizes in px.', group('size', toNumber)],
    ['borderWidth', 'Border widths in px.', group('border-width', toNumber)],
    ['opacity', 'Opacities, 0 to 1.', group('opacity', toNumber)],
    [
      'fontFamily',
      'Font family names (without fallbacks).',
      group('font.family', (value) => value),
    ],
    ['fontWeight', 'Font weights.', group('font.weight', toNumber)],
    ['fontSize', 'Font sizes in px.', group('font.size', toNumber)],
    ['textStyles', 'Text styles; font sizes in px, letter spacing in em.', textStyles],
  ];
  return [
    '// Generated from tokens.json by `pnpm --filter @kickoff/tokens generate`. Do not edit.',
    '',
    ...sections.flatMap(([name, doc, value]) => [
      `/** ${doc} */`,
      `export const ${name} = ${JSON.stringify(value, null, 2)} as const;`,
      '',
    ]),
    '/** A semantic colour, e.g. `bgPage`. Both themes have the same names. */',
    'export type ColorToken = keyof typeof light;',
    '',
  ].join('\n');
};
