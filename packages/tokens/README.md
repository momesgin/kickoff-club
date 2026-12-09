# @kickoff/tokens

Design tokens from the Penpot library, compiled for code.

- `tokens.json` is the source: a Tokens Studio export from Penpot (sets `core`, `mode/light`,
  `mode/dark`).
- `src/generated/tokens.css` holds CSS custom properties. Light values sit on `:root`; dark
  values apply under `prefers-color-scheme: dark` or `data-theme="dark"`.
- `src/generated/tokens.ts` holds the same values as TypeScript constants, for emails and logic
  that can't read CSS.

## Updating tokens

1. In Penpot, export the tokens and replace `tokens.json` with the export.
2. Run `pnpm --filter @kickoff/tokens generate`.
3. Commit `tokens.json` and the generated files together. A test fails if they drift apart.

Units: spacing, sizes and font sizes in `rem`; radius and borders in `px`; letter spacing in
`em`; line height unitless.
