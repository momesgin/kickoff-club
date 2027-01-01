# Kickoff Club

Premier League score picks for every matchweek. Guess the score of every match. Your picks stay
sealed until the deadline, even from the league admin, and the tables update themselves when the
results come in.

Play in Everyone's EPL, the league every player is in. Make a private league for your friends, or
find a public league and join it in one tap. It is free to play and it is not a betting app: no
money goes in or out.

> Status: in active development. The build plan lives in the GitHub milestones and issues.

## See it in action

<!-- To replace the video: run `pnpm --filter @kickoff/web e2e:videos`, drag
     apps/web/e2e/videos/readme.mp4 into a comment on issue #401, and paste the link GitHub gives
     you below. It has to be alone on its line to show as a player. -->

**A matchweek in a minute and a half.** Sign in, add every club's badge from one picture, make
your picks, see them all open at the deadline, check the table, and ask the league assistant for a
change.

https://github.com/user-attachments/assets/9ab0c311-6e66-46f2-b22e-ce48266ed5a7

The players, scores and badges are made up.

## What you can do

- **Score picks:** an exact score gets 3 points and the right result (win or draw) gets 1. Each
  pick saves as you make it, and you can change or clear it until the deadline.
- **Sealed picks:** picks are locked with timelock encryption until the deadline, so nobody can
  read them early, not even the admin or the database. After the deadline everyone's picks show
  under each match, and big leagues show the most picked scores.
- **Everyone's EPL:** every player is in it, with no sign-up step.
- **Private and public leagues:** you join a private league with an invite link or code, at once or
  after the admin approves you, which the admin chooses. A public league shows in search, and anyone can join it at once. The Leagues
  page has a search box and All, Private and Public filters.
- **Home/Away leagues:** a league that played Home or Away before it moved here can keep that.
  Players still enter a score, and it counts as Home or Away. A draw counts as Away.
- **Moving a league in:** give players starting points, or let Claude read old league screenshots
  and CSV files. The admin checks the result before anything is saved.
- **Results and tables:** results for each matchweek, live scores while matches are on, and a
  table that reloads itself during matches.
- **League admin:** invite players, approve requests, change settings, upload team images, see a
  log of admin actions, start the next season or delete the league. An AI assistant answers
  questions about the league and can propose a new name for an imported player, which the admin
  approves and can undo.
- **Reminders:** an email before the deadline, at a time each player chooses.
- **Claude can read your leagues:** connect Claude, or another AI app, to the Kickoff Club MCP
  server and ask "How am I doing in my league?". See [docs/ai.md](docs/ai.md).
- **Phones and computers:** add it to your Home Screen like an app. On a computer the pages use
  the wider screen. Dark theme by default, with a light theme too.

## Repository layout

This is a [pnpm](https://pnpm.io) workspace managed with [Turborepo](https://turborepo.com).
`apps/` holds things we deploy or run; `packages/` holds code the apps share.

| Path                    | What it is                                                           |
| ----------------------- | -------------------------------------------------------------------- |
| `apps/web`              | Next.js web app: pages, server actions and API routes                |
| `packages/tokens`       | Design tokens from the Penpot file, compiled to CSS variables        |
| `packages/ui`           | React components that mirror the Penpot library, with Storybook      |
| `packages/core`         | Pure domain logic: scoring, deadlines and sealed picks               |
| `packages/db`           | Postgres schema, migrations and typed queries                        |
| `packages/email`        | Email templates and sender                                           |
| `packages/fixtures`     | Fixtures provider (football-data.org) and the scheduled sync         |
| `packages/backup`       | Encrypted, tested copies of the production database                  |
| `packages/import`       | Reads old league screenshots with Claude, with self-checks           |
| `packages/pool-actions` | What can be read and done in a league, defined once for every caller |
| `packages/agent`        | League assistant: AI model adapters and the agent loop               |
| `packages/config`       | Shared TypeScript and Vitest settings                                |
| `packages/mcp-server`   | Kickoff Club MCP server that exposes picks and standings to Claude   |

Early code called a league a "pool", so some names in the code, like `pool-actions` and
`db:test-pool`, still say pool.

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

`db:test-data` makes 8 fake players who are in EPL, a score league (Office Picks) with you as
admin, a pick for each player in every matchweek played so far, and every league's table. It also
makes 30 more fake players in EPL, so EPL is big enough to show the most picked scores, and four
public leagues of them that you can find in search and join. `--admin-name` sets your name in the
leagues, and `--seed` changes the picks.

`--home-away` also makes a Home/Away league (Sunday Group) with you as admin. It counts from
Matchweek 10, with starting points and two people waiting to join, like a league that moved to the
app partway through. Players in it also get the Home or Away their score gives, as the app saves
it. It's left out by default, so demos show score leagues only.

`db:test-data` only runs against a database on this computer. Running it again only adds what is
missing. It never deletes a league: if you ran it before, with other league names or with
`--home-away`, the old test leagues stay. Delete them in the app, under Manage.

#### Demo data, with no API key

`pnpm --filter @kickoff/fixtures demo` loads a made-up Premier League season in place of the
fixtures sync: every club plays every other club twice, Matchweeks 1 to 17 are played with
made-up scores, and Matchweek 18 opens for picks on the first Saturday at least two days from
today. It needs no `FOOTBALL_DATA_API_KEY` and only runs against a database on this computer.
Run `db:competition-leagues` and `db:test-data` after it, as above.

The season is made around the day you load it, so once Matchweek 18's deadline passes, start
again with a new database. To keep your own local data, give the demo a database of its own:

```sh
docker compose exec postgres createdb -U kickoff kickoff_demo
export DATABASE_URL=postgres://kickoff:kickoff@localhost:5432/kickoff_demo
pnpm --filter @kickoff/db db:migrate
pnpm --filter @kickoff/fixtures demo
pnpm --filter @kickoff/db db:competition-leagues
pnpm --filter @kickoff/db db:test-data --admin mo@example.com --admin-name Mo
```

Every command in that terminal then uses the demo database, `pnpm dev` too.

#### End-to-end tests and demo videos

The tests in `apps/web/e2e` use the app on a phone-sized screen in a real browser, like a player
would, with [Playwright](https://playwright.dev). The `e2e` project runs each scene at full speed.
The `demo` project runs the same scenes slowed down to a person's pace, with a circle on every tap
and a video. The `videos` project makes the two finished videos.

```sh
pnpm --filter @kickoff/web exec playwright install chromium  # once
pnpm --filter @kickoff/web e2e:ui     # Playwright's UI mode: pick e2e or demo, then a test
pnpm --filter @kickoff/web e2e        # every scene at full speed, in the terminal
pnpm --filter @kickoff/web e2e:demo   # every scene, slowed down and recorded
pnpm --filter @kickoff/web e2e:videos # the LinkedIn and README videos, as MP4
```

The scenes: signing in with an emailed code, reading the scoring rules and making picks, sealed
picks and everyone's picks after the deadline, results and the table, and finding and joining a
public league. League search isn't in the demos, so the `demo` project skips that scene.

In the demo every wait is 1.3 times as long as it first was. `DEMO_PACE=1.5` before the command
makes it slower still, and `DEMO_PACE=1` gives the first pace.

The finished videos land in `apps/web/e2e/videos/`, which is git-ignored:

- `linkedin.mp4`: about 85 seconds, 1080 by 1920, the same tour in a phone's shape.
- `readme.mp4`: about 85 seconds, 1600 by 1200, a tour of the whole app.

Both show the app in a phone frame with a caption for each step, and leave out page loads. Their
first frame has its caption, since players show it before anyone presses play. They need
[ffmpeg](https://ffmpeg.org) (`brew install ffmpeg` on a Mac) and `ANTHROPIC_API_KEY` in `.env`:
Claude really reads the badges and answers as the assistant, which costs a few cents a run. Without
a key they are skipped. To make one, add its name: `e2e:videos linkedin`.

The clubs' logos are their trademarks, so the videos draw made-up badges in the clubs' colours
(`apps/web/e2e/badges.ts`). Making a video changes the demo database: it replaces the team images
and the Office Picks logo, and may change a few of a fake player's picks so the table shows someone
going up and someone going down.

The demo scenes land in `apps/web/e2e/test-results/`, one folder per test, as `video.webm`. A failed test
also leaves a `trace.zip` there: a step-by-step record of the test (each action, the page, network
and console) that UI mode shows, or `pnpm --filter @kickoff/web exec playwright show-trace <path>`
opens.

The tests need the demo data above, with `mo@example.com` as the admin. They start the app
themselves to read the sign-in codes it prints, so stop your own `pnpm dev` first, and open every
page once before the first test, so the dev server has built them. Each test puts the player back
first: no picks for the open week, and in none of the public leagues.

#### One test league

To try one league on its own, or to get CSV files for the import:

```sh
pnpm --filter @kickoff/db db:test-pool --admin you@example.com --csv ../../csv-test
```

`--admin` makes you the league's admin; leave it out for a fake one. `--players` (default 8),
`--home-away` (Home or Away taps in place of scores) and `--seed` change the league, and `--csv` writes the last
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

## Running your own copy

[docs/deployment.md](docs/deployment.md) has the steps. The privacy policy and the terms in this
repository are written for one person in British Columbia, Canada, so write your own before other
people use your copy. Until you set `LEGAL_OWNER_NAME` and `LEGAL_CONTACT_EMAIL`, the app shows
neither. See [Privacy policy and terms](docs/deployment.md#privacy-policy-and-terms).

## Football data

Football data provided by the Football-Data.org API ([football-data.org](https://www.football-data.org)).
The repository has no club logos: an admin uploads team images in the app.

## License

[MIT](LICENSE)
