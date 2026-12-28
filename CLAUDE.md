# Kickoff Club: conventions for agents and humans

Sports picks with friends for every round, sealed until kickoff. TypeScript monorepo (pnpm
workspaces + Turborepo). Read this before changing code; the README covers setup.

## Commands

- `pnpm check`: format check, lint, type check and unit tests. Run it before every commit.
- `pnpm turbo run test --filter=@kickoff/<name>`: one workspace only.
- `pnpm format`: fix formatting.
- `pnpm storybook`: browse the components at http://localhost:6006.

## Layout

- `apps/` are things we deploy or run: `web` (Next.js), `agent` (Claude Agent SDK harness).
- `packages/` is shared code: `tokens`, `ui`, `core`, `db`, `email`, `fixtures`, `import`, `backup`, `mcp-server`,
  `config`.
- `core` is pure logic with no I/O. Anything that talks to the network or the database lives
  elsewhere.
- Workspaces import each other by package name (`@kickoff/core`), never by relative path across
  folders.

## Code

- TypeScript strict everywhere. No `any`, no non-null `!` without a comment saying why it's safe.
- Named exports only; no default exports (config files are the exception).
- Lint runs with zero warnings allowed. Fix the cause; don't disable a rule to get green.

## Components (`packages/ui`)

Every component lives in its own folder with the same four files:

```
Button/
  Button.tsx            component
  Button.module.css     styles (CSS Modules)
  Button.stories.tsx    Storybook stories, incl. a stress story (long text, 320px)
  Button.test.tsx       unit tests
```

- Styles use design tokens only: `var(--space-4)`, `var(--color-text-primary)`. No raw colours,
  px/rem sizes or bare font values; Stylelint (`pnpm lint:css`) rejects them everywhere.
- CSS Modules class names are camelCase (`styles.submitBar`).
- Stories run as tests (`pnpm --filter @kickoff/ui test`) in a real Chromium: a story that throws,
  fails its `play` function or has an accessibility violation fails CI.
- Components mirror the Penpot library by name and variants.
- `src/compositions/` holds stories only: several components put together like a real screen,
  with fake data. Nothing there is exported. See its README.
- Support light and dark themes, keyboard use and screen readers.
- Home team is always on the left, away on the right.

## Outside services

Every outside service (database host, email, fixtures API, auth, drand, Claude) sits behind an
interface we own, with one adapter per provider in an `adapters/` folder. App code imports the
interface, never the vendor SDK. ESLint blocks vendor imports outside `adapters/`.

## Security and privacy

- Never commit secrets. Configuration comes from environment variables validated at startup.
- Picks are sealed with timelock encryption until the deadline. Nothing, including admin tools,
  logs and the MCP server, may expose another player's pick before then.
- Collect the least personal data possible.

## Tests

- Unit tests sit next to the code (`*.test.ts`). `core`, `db` queries and `mcp-server` target 80%
  line coverage.
- Test behaviour, not implementation. Every bug fix gets a test that fails without the fix.

## Git and pull requests

- One issue, one PR, one concern. Conventional Commit messages and PR titles.
- PR descriptions explain the decisions and the alternatives turned down.
- PRs are squash-merged; the PR title is the only commit message on `main`.
- Dependencies: widely used, maintained and MIT-compatible only. Explain each new one in the PR.
