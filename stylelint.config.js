// @ts-check

/**
 * CSS rules for the whole monorepo. On top of the standard config, styles may only use design
 * tokens: raw colours, pixel or rem sizes and bare typography values are rejected, so every
 * value traces back to tokens.json (and to Penpot).
 *
 * @type {import('stylelint').Config}
 */
export default {
  extends: ['stylelint-config-standard'],
  ignoreFiles: [
    '**/node_modules/**',
    '**/.next/**',
    '**/coverage/**',
    '**/dist/**',
    '**/storybook-static/**',
    // The token values themselves live here.
    'packages/tokens/src/generated/**',
  ],
  rules: {
    // --- Tokens only -------------------------------------------------------------------------
    'color-no-hex': true,
    'color-named': 'never',
    'function-disallowed-list': [
      ['rgb', 'rgba', 'hsl', 'hsla', 'hwb', 'lab', 'lch', 'oklab', 'oklch', 'color'],
      {
        message: (/** @type {string} */ fn) =>
          `Use a colour token, e.g. var(--color-text-primary), not ${fn}().`,
      },
    ],
    'unit-disallowed-list': [
      ['px', 'rem', 'em', 'pt', 'pc', 'cm', 'mm', 'in', 'q'],
      {
        // Custom properties can't be used in media queries, so breakpoints are written in rem.
        ignoreMediaFeatureNames: { rem: ['width', 'min-width', 'max-width'] },
        // Readable line lengths for page columns are layout choices, not design tokens.
        ignoreProperties: { rem: ['max-width', 'max-inline-size'] },
        message: (/** @type {string} */ unit) =>
          `Use a size token, e.g. var(--space-4), not a raw "${unit}" value.`,
      },
    ],
    'declaration-property-value-allowed-list': [
      {
        '/^(font|font-family|font-size|font-weight|line-height|letter-spacing)$/': [
          '/^var\\(/',
          'inherit',
        ],
      },
      {
        message: (/** @type {string} */ prop) =>
          `Use a typography token for "${prop}", e.g. var(--text-body).`,
      },
    ],

    // iOS Safari still needs the prefixed version to stop text growing on rotate.
    'property-no-vendor-prefix': [true, { ignoreProperties: ['-webkit-text-size-adjust'] }],

    // --- CSS Modules ---------------------------------------------------------------------------
    // Class names are read from JavaScript (styles.submitBar), so they are camelCase.
    'selector-class-pattern': [
      '^[a-z][a-zA-Z0-9]*$',
      { message: (/** @type {string} */ name) => `Use a camelCase class name, not "${name}".` },
    ],
    'selector-pseudo-class-no-unknown': [true, { ignorePseudoClasses: ['global'] }],
  },
  overrides: [
    {
      // Storybook's own preview CSS styles Storybook's class names (e.g. .docs-story), which we
      // don't choose. It isn't a CSS Module, so the camelCase rule doesn't apply there.
      files: ['packages/ui/.storybook/**/*.css'],
      rules: { 'selector-class-pattern': null },
    },
  ],
};
