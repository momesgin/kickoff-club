# Kickoff Club

Weekly sports picks with friends. Pick a side for every match, your picks stay sealed until kickoff,
and the table updates itself when the results come in. Built for the Premier League first, designed
to take other competitions later.

> Status: early development. The build plan lives in the GitHub milestones and issues.

## Repository layout

This is a [pnpm](https://pnpm.io) workspace managed with [Turborepo](https://turborepo.com).
`apps/` holds things we deploy or run; `packages/` holds code the apps share.

| Path                    | What it is                                                         |
| ----------------------- | ------------------------------------------------------------------ |
| `apps/web`              | Next.js web app: pages, server actions and API routes              |
| `packages/tokens`       | Design tokens from the Penpot file, compiled to CSS variables      |
| `packages/ui`           | React components that mirror the Penpot library, with Storybook    |
| `packages/core`         | Pure domain logic: scoring, deadlines and sealed picks             |
| `packages/db`           | Postgres schema, migrations and typed queries                      |
| `packages/email`        | Email templates and sender                                         |
| `packages/fixtures`     | Fixtures provider (football-data.org) and the scheduled sync       |
| `packages/import`       | Reads old league screenshots with Claude, with self-checks         |
| `packages/pool-actions` | What can be read and done in a pool, defined once for every caller |
| `packages/agent`        | Pool assistant: AI model adapters and the agent loop               |
| `packages/config`       | Shared TypeScript and Vitest settings                              |
| `packages/mcp-server`   | Kickoff Club MCP server that exposes picks and standings to Claude |

How the AI parts work, including how to connect Claude to Kickoff Club, is in
[docs/ai.md](docs/ai.md).

Shared tooling config sits at the root: `eslint.config.js`, `stylelint.config.js` and `.prettierrc.json`; TypeScript and Vitest settings live in
`packages/config` (`@kickoff/config`).

## Getting started

You need Node.js 24 (see `.nvmrc`) and Corepack, which ships with Node.

```sh
corepack enable     # installs the pnpm version pinned in package.json
pnpm install
pnpm check          # format check, lint, type check and tests for every workspace
pnpm dev            # the web app on http://localhost:3000
pnpm storybook      # the component library on http://localhost:6006
```

The component tests in `packages/ui` render each story in a headless Chromium. Install it once
with `pnpm --filter @kickoff/ui exec playwright install chromium`. The published Storybook for
`main` is at https://momesgin.github.io/kickoff-club/.

### Local database

The app talks to Postgres. For development, run one in Docker:

```sh
cp .env.example .env   # local settings; .env is git-ignored
pnpm db:up             # starts Postgres 18 on localhost:5432
pnpm --filter @kickoff/db db:migrate
```

#### Test data

To try the app with full leagues, load the Premier League fixtures, then fill the database with
test data:

```sh
pnpm --filter @kickoff/fixtures sync PL  # needs FOOTBALL_DATA_API_KEY in .env
pnpm --filter @kickoff/db db:competition-leagues
pnpm --filter @kickoff/db db:test-data --admin you@example.com
```

`db:test-data` makes 8 fake players who are in EPL, a score league and a Home/Away league with
you as admin, a pick for each player in every week played so far, and every league's table. The
Home/Away league counts from Matchweek 10, with starting points and two people waiting to join,
like a league that moved to the app partway through. Players in it also get the Home or Away
their score gives, as the app saves it. `--seed` changes the picks. It only runs against a
database on this computer. Running it again only adds what is missing.

#### A test pool

To try one league on its own, or to get CSV files for the import:

```sh
pnpm --filter @kickoff/db db:test-pool --admin you@example.com --csv ../../csv-test
```

`--admin` makes you the pool's admin; leave it out for a fake one. `--players` (default 8),
`--home-away` (Home or Away taps in place of scores) and `--seed` change the pool, and `--csv` writes the last
two weeks as CSV files with the answer the import should give. It only runs against a database
on this computer. Running it again with the same seed only adds weeks played since.

The players' addresses end in `@example.com`. With `RESEND_API_KEY` empty, no email is sent:
sign-in codes print in the `pnpm dev` terminal, so you can sign in as any player. Sign-in limits
are off when running locally.

Without Docker, the tests still run: they use an in-memory Postgres
([PGlite](https://pglite.dev)). With `TEST_DATABASE_URL` set they also test against the real server.

## Scripts

| Command              | What it does                                |
| -------------------- | ------------------------------------------- |
| `pnpm dev`           | Runs every app in watch mode                |
| `pnpm build`         | Builds every workspace, in dependency order |
| `pnpm lint`          | ESLint with zero warnings allowed           |
| `pnpm typecheck`     | TypeScript in strict mode, no output        |
| `pnpm test`          | Unit tests with Vitest                      |
| `pnpm test:coverage` | Unit tests with a coverage report           |
| `pnpm format`        | Formats every file with Prettier            |
| `pnpm db:up`         | Starts the local Postgres in Docker         |
| `pnpm db:down`       | Stops it (the data is kept)                 |
| `pnpm check`         | Everything CI runs, in one go               |

Run a task for one workspace with a filter, for example `pnpm turbo run test --filter=@kickoff/core`.

## How this project is built

Development is done with [Claude Code](https://claude.com/claude-code), with every change reviewed
by a human before it merges. Each change starts as a GitHub issue and lands as one small pull request
with a Conventional Commit title.

## License

[MIT](LICENSE)
