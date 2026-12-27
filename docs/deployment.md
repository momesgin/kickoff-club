# Deployment

Production and previews run on Vercel with a Neon Postgres database. Why it is set up this way:
[ADR 0010](adr/0010-deploy-on-vercel-with-neon.md).

| What             | Where it happens                                                                            |
| ---------------- | ------------------------------------------------------------------------------------------- |
| Pull request     | A preview only with the `preview` label (see [Previews](#11-previews))                      |
| Preview database | Neon branch `preview/<git branch>`, a copy of production                                    |
| Merge to `main`  | Vercel builds and promotes the production deployment                                        |
| Migrations       | In the build, before `next build`; a failure stops the deploy                               |
| Function region  | `apps/web/vercel.json`, next to the database (see [Choose a region](#choose-a-region))      |
| Skipped branches | `git.deploymentEnabled` in `apps/web/vercel.json`: Vercel builds `main` and no other branch |

## Choose a region

Pick one place for both the Vercel functions and the Neon database, as close as you can to where
most of your players live. Every page asks the database for something, often more than once, so
the functions and the database must be in the **same** region. If they are far apart, each page
waits for every query to cross that distance. Where you, the developer, live doesn't matter.

These are the places both Vercel and Neon offer:

| Players near              | Vercel functions  | Neon database (AWS)        |
| ------------------------- | ----------------- | -------------------------- |
| US and Canada, west coast | `pdx1` Portland   | `us-west-2` Oregon         |
| US and Canada, east coast | `iad1` Washington | `us-east-1` Virginia       |
| US Midwest, Great Lakes   | `cle1` Cleveland  | `us-east-2` Ohio           |
| South America             | `gru1` São Paulo  | `sa-east-1` São Paulo      |
| UK and Ireland            | `lhr1` London     | `eu-west-2` London         |
| Rest of Europe            | `fra1` Frankfurt  | `eu-central-1` Frankfurt   |
| South and East Asia       | `sin1` Singapore  | `ap-southeast-1` Singapore |
| Australia and NZ          | `syd1` Sydney     | `ap-southeast-2` Sydney    |

This deployment uses Portland (`pdx1` and `us-west-2`), because its players are in Vancouver.
Vercel has more regions than these, but Neon isn't in them. The full lists are in
[Vercel's regions](https://vercel.com/docs/regions) and [Neon's regions](https://neon.com/docs/introduction/regions).

Where to set it:

- **Vercel functions:** `"regions"` in `apps/web/vercel.json`, for example `["fra1"]`. It takes
  effect on the next deploy. Without it, Vercel uses `iad1`.
- **Neon database:** chosen when you create the database (step 2). It can't be changed later: to
  move, create a new database in the new region and copy the data across.

## One-time setup

You need owner access to the GitHub repository. Each step is done once.

### 1. Vercel project

1. Sign in at [vercel.com](https://vercel.com) with GitHub (the Hobby plan is enough).
2. **Add New › Project**, import `kickoff-club`, and allow the Vercel GitHub app on that
   repository only.
3. Set **Root Directory** to `apps/web`. Vercel finds pnpm and the workspace by itself; leave the
   build and install commands as they are (`vercel.json` sets the build command).
4. Press **Deploy**. This first build succeeds, but the site shows an error until the database
   and secrets below are in place. That's expected.
5. Open **Settings › Build and Deployment › Node.js Version** and pick **24.x**. Vercel's default
   is newer than we support, and the install stops on the `engines` check in `package.json`.

### 2. Neon database

1. In the Vercel project, open **Storage › Create Database › Neon**.
2. Region: the one you chose in [Choose a region](#choose-a-region), the same place as the
   functions in `apps/web/vercel.json` (this deployment: **Portland, West (pdx1)**, AWS
   `us-west-2`). Plan: Free.
3. Connect it to the project for **Production** and **Preview**, and turn on
   **database branch for each preview deployment**. This sets `DATABASE_URL` and
   `DATABASE_URL_UNPOOLED` for you.

### 3. Environment variables

In **Settings › Environment Variables**. Mark secrets as sensitive.

| Variable               | Production                         | Preview         |
| ---------------------- | ---------------------------------- | --------------- |
| `BETTER_AUTH_SECRET`   | `openssl rand -base64 32`          | a different one |
| `RESEND_API_KEY`       | from Resend (step 4)               | same key        |
| `EMAIL_FROM`           | `Kickoff Club <hello@your-domain>` | same            |
| `GOOGLE_CLIENT_ID`     | optional (step 5)                  | leave unset     |
| `GOOGLE_CLIENT_SECRET` | optional (step 5)                  | leave unset     |

Leave `BETTER_AUTH_URL` unset: each deployment knows its own address. Set it only for a custom
domain that isn't the project's main one.

### 4. Email (Resend)

Sign in at [resend.com](https://resend.com) and create an API key with "sending access" only.
Until you verify a domain you own, Resend only delivers to your own address, so other players
won't get codes. Add the domain under **Domains** and copy the DNS records it shows to your DNS
provider. Once Resend shows it as verified, set `EMAIL_FROM` to an address on it, then redeploy.

If emails still fail (for example "couldn't be sent" after **Send invites**), the Vercel logs
show a line such as `Pool invites not sent` with Resend's error code and what to check.

### 5. Google sign-in (optional)

In [Google Cloud Console › Credentials](https://console.cloud.google.com/apis/credentials) create
an OAuth client ID (type Web application) with the redirect URI
`https://<production domain>/api/auth/callback/google`. Previews can't use Google, because Google
only accepts redirect addresses registered in advance.

### 6. First deploy

Redeploy from the Vercel dashboard, or merge any PR. The build log shows `Migrations applied.`
before the Next.js build.

### 7. Fixture sync

The scheduled **Sync fixtures** workflow (`.github/workflows/fixtures.yml`) loads the season's
teams, rounds and matches from football-data.org every 6 hours.

1. Register at [football-data.org](https://www.football-data.org/client/register) (free plan,
   10 requests a minute). The API key arrives by email.
2. In GitHub, open **Settings › Environments › New environment** and name it `production`. Under
   **Deployment branches and tags**, choose **Selected branches and tags** and add `main`.
3. In that environment, add two secrets:
   - `FOOTBALL_DATA_API_KEY`: the key from step 1.
   - `DATABASE_URL`: the production connection string, from **Vercel › Storage › your Neon
     database › .env.local** (the pooled `DATABASE_URL`, not a preview branch).
4. Run it once by hand: **Actions › Sync fixtures › Run workflow**. The run's summary page lists
   what it added or changed.

The **Live scores** workflow (`.github/workflows/live-scores.yml`) uses the same two secrets. It
runs every 5 minutes and asks football-data.org for the last 12 hours of matches (one request),
but only opens the database while a match is on (from kickoff to 3 hours later). The free Neon
plan sleeps after 5 idle minutes and allows 100 compute hours a month, so a job that queried it
every 5 minutes would keep it awake and use the month up in about 17 days. Nothing to set up
beyond the secrets above. On the free plan the API's live scores can lag a few minutes behind.

GitHub doesn't promise to run scheduled workflows on time, and often skips them. So the app also
updates scores itself: add `FOOTBALL_DATA_API_KEY` in **Vercel › Settings › Environment
Variables** (Production). Then, while a match is on, opening the Results, My picks or Table page
brings the scores up to date, at most once a minute for everyone together, after the page is
sent. The same update also locks rounds at their deadline and opens their picks, but never sends
emails: those stay with the workflow. Without the key, only the workflow updates scores.

GitHub pauses scheduled workflows in a repository with no activity for 60 days; re-enable it
from the Actions tab if that happens.

#### Faster live scores (optional)

football-data.org's free plan sends delayed scores. In a test on Dec 27, 2026, Big Balls Sports
Data's free plan showed both goals of a match about 5 to 6 minutes earlier (#603). With a Big
Balls key, live scores come from Big Balls, and football-data.org still gives fixtures,
matchweeks, kickoff times, full time and the final score. Scoring always uses football-data.org's
final score.

1. Get a free key at [bigballsdata.com](https://bigballsdata.com/signup).
2. Add it as `BIGBALLS_API_KEY` in the GitHub `production` environment's secrets, and in
   **Vercel › Settings › Environment Variables** (Production). Redeploy.

While Big Balls gives a match's score, no match minute is shown: football-data.org's minute is
behind that score, and Big Balls sends none. When Big Balls fails or doesn't have a match, the app
uses football-data.org's score and minute, as without the key. The free plan allows 1,000
requests a day (2,000 if you sign up with GitHub). The app asks once a minute at most while a
match is on, plus the workflow every 5 minutes: about 70 an hour, so a full Saturday stays under
the limit. Big Balls' terms allow showing its data in the app, but not passing its raw data on
through an API, file or feed.

### 8. Your league's pool

Until the admin screens exist (#41), a script creates the real pool with its players. It runs
from your computer, so the member list (names and emails) never goes into the repository.

1. Copy `packages/db/seed/pool.example.json` to `packages/db/seed/pool.json` (git ignores every
   other `.json` in that folder) and fill in the pool, its admin and the players. Names are 1 to
   30 characters; each player can change theirs on the welcome step.
2. Run it against production after step 7 has loaded the season:

   ```sh
   DATABASE_URL='<production URL from step 7>' pnpm --filter @kickoff/db db:seed-pool seed/pool.json
   ```

3. Tell the players to sign in at the app's address with that email. Their first emailed code
   confirms the address and asks for their name and time zone.

It's safe to run again: add a late player to the file and rerun. It never changes a name,
role or rule that's already there.

#### A Home/Away league that moves to the app partway through a season

`db:seed-league` creates a Home/Away league (1 point per right pick, a draw counts as Away) with
each player's points so far (#505). The admin must have signed in once. Every other player is a
name with starting points; when they join, the admin merges them into that name in the league's
members screen and their points carry over. The league counts from the first round still open
for picks, and the admin can change starting points in the app until that round locks.

1. Copy `packages/db/seed/league.example.json` to `packages/db/seed/league.json` and fill it in.
2. Run it:

   ```sh
   DATABASE_URL='<production URL>' pnpm --filter @kickoff/db db:seed-league seed/league.json
   ```

#### Admin of the competition league

A competition league like EPL has no admin by default. To give the app's owner every admin feature
there (#507), run this once they have signed in, and again after a new season's league is made:

```sh
DATABASE_URL='<production URL>' pnpm --filter @kickoff/db db:competition-admin --email you@example.com
```

#### Starting fresh

`db:reset` deletes every account except the ones kept with `--keep`, and every private league.
It keeps the competition leagues (EPL), competitions, seasons, rounds, fixtures, results, teams
and the kept accounts with their picks. It can't be undone. Without `--yes` it only counts:

```sh
DATABASE_URL='<production URL>' pnpm --filter @kickoff/db db:reset --keep you@example.com
DATABASE_URL='<production URL>' pnpm --filter @kickoff/db db:reset --keep you@example.com --yes
```

### 9. Deadline reminders

The scheduled **Deadline reminders** workflow (`.github/workflows/reminders.yml`) asks the app
every hour to email players who still have picks to make. The app does the sending, so
GitHub only needs a shared secret and the app's address.

1. Generate a secret: `openssl rand -base64 32`.
2. In Vercel, **Settings › Environment Variables**, add `JOBS_SECRET` with that value for
   **Production** only, then redeploy.
3. In GitHub, **Settings › Environments › production**: add the secret `JOBS_SECRET` (same value)
   and the variable `APP_URL` with the production address, e.g. `https://kickoff-club.vercel.app`.
4. Run it once by hand: **Actions › Deadline reminders › Run workflow**. It answers
   `{"sent":0,"failed":0}` when nobody is due. A 404 means the secret doesn't match.

The **reveal job** (`/api/jobs/reveal`) uses the same secret and address. It has no schedule of
its own: the Live scores workflow calls it while matches are on, and the Sync fixtures workflow
after a sync that changed something. It locks each round at its deadline, opens the picks with
drand's public beacon, updates every pool's table and sends each player one "picks are open"
email (their picks if receipts are on, a link to everyone's if reveal alerts are on). Both
workflows skip it while nothing is on, so the database can sleep.

### 10. History import (optional)

Admins can turn their league's old table or picks into starting points, from screenshots or a CSV
of their old sheet (Manage › Settings › Import old results). Claude Haiku reads each one, for about
0.2¢. Without a key the option is hidden.

1. In the [Claude Console](https://console.anthropic.com), make a workspace for Kickoff Club and
   set its **spend limit** (a few dollars is plenty). This is the hard backstop.
2. Create an API key in that workspace.
3. In Vercel, add `ANTHROPIC_API_KEY` for **Production** only, then redeploy.
4. Optional: `IMPORT_MONTHLY_BUDGET_CENTS` caps all pools together each month (default 400, so
   $4). Each pool also stops at $1 a month. The app books the most a reading could cost before
   it calls Claude, so the caps hold even when uploads overlap.

### 11. Previews

Vercel's free plan allows 100 deployments a day, so it doesn't build every push to every PR.
The **Preview** workflow (`.github/workflows/preview.yml`) deploys a PR when it has the
`preview` label, and again after each new push while the label is on. It posts the address on
the PR and uses the Preview environment variables and Neon branch, as before.

1. In Vercel, **Account Settings › Tokens**, create a token for this workflow.
2. Run `npx vercel link` in the repository once and open `.vercel/project.json`: it has the
   `orgId` and `projectId`. (Git ignores `.vercel`.)
3. In GitHub, **Settings › Secrets and variables › Actions**, add the repository secrets
   `VERCEL_TOKEN`, `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID`.
4. Create a `preview` label and add it to a PR to try it.

## Day to day

- **A migration in a PR** runs on that PR's preview branch first when the PR has the `preview`
  label. Keep migrations backwards compatible: the old deployment serves traffic while the new one
  builds.
- **A failed production deploy** leaves the previous one live. Fix forward with a new PR.
- **"Deployment rate limited"** on a `main` commit means Vercel's 100 deployments a day were
  used up, so that merge never built and production stays on the last one that did. The limit is
  a rolling 24 hours: later, merge the next PR or use **Deployments › … › Create Deployment**
  with `main`. (Redeploy builds the old commit again, not the newest one.) Every deployment counts, failed ones and preview builds included.
- **Rolling back** code: **Deployments › … › Promote** on an older deployment. This doesn't undo
  migrations, which is why they must stay compatible.
