# Deployment

Production and previews run on Vercel with a Neon Postgres database. Why it is set up this way:
[ADR 0010](adr/0010-deploy-on-vercel-with-neon.md).

| What             | Where it happens                                                                                      |
| ---------------- | ----------------------------------------------------------------------------------------------------- |
| Pull request     | A preview only with the `preview` label (see [Previews](#11-previews))                                |
| Preview database | Neon branch `preview/<git branch>`, a copy of production                                              |
| Merge to `main`  | The **Deploy** workflow, which backs up the database first when there are new migrations              |
| Migrations       | In the build, before `next build`; a failure stops the deploy                                         |
| Backups          | Every night, after each deadline and before migrations (see [Database backups](#12-database-backups)) |
| Function region  | `apps/web/vercel.json`, next to the database (see [Choose a region](#choose-a-region))                |
| Vercel and Git   | `git.deploymentEnabled` in `apps/web/vercel.json`: Vercel deploys no branch by itself                 |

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
| `LEGAL_OWNER_NAME`     | your name (see below)              | same            |
| `LEGAL_CONTACT_EMAIL`  | your contact email (see below)     | same            |

Leave `BETTER_AUTH_URL` unset: each deployment knows its own address. Set it only for a custom
domain that isn't the project's main one.

#### Privacy policy and terms

`LEGAL_OWNER_NAME` and `LEGAL_CONTACT_EMAIL` are the name and email address that `/privacy` and
`/terms` show. Anyone can read them there. Set both or neither: with only one, or with an address
that isn't valid, every page of the app fails.

**Write your own text before you set them.** The text in `apps/web/src/app/privacy/page.tsx` and
`apps/web/src/app/terms/page.tsx` is for this project's own site. It says that one person in
British Columbia, Canada runs the app, it uses the laws and courts of British Columbia, and it
names the companies this site uses. If you run your own copy, change both pages so that they are
true for you and for the law where you live, and change `LAST_UPDATED` in
`apps/web/src/app/_legal/details.ts`.

Without the two variables, `/privacy` and `/terms` only say that there is no policy or terms yet,
and the sign-in pages and Profile don't link to them. Emails still link to `/privacy`. Add both
before you let other people sign in.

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

The **Deploy** workflow (`.github/workflows/deploy.yml`) puts `main` in production. It needs the
`production` environment with `DATABASE_URL` (step 7) and the three Vercel secrets (step 11). Then
merge any PR, or run it by hand: **Actions › Deploy › Run workflow**. Vercel's build log shows
`Migrations applied.` before the Next.js build. A new, empty database needs no backup first.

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
sent. The page waits for the update (4 seconds at most) only when a match should be over but the
database has it as being played, so the first visitor after full time doesn't see it as live. The same
update also locks rounds at their deadline and opens their picks, but never sends
emails: those stay with the workflow. Without the key, only the workflow updates scores.

GitHub pauses scheduled workflows in a repository with no activity for 60 days; re-enable it
from the Actions tab if that happens.

#### Faster live scores (optional)

football-data.org's free plan sends delayed scores. In a test on Dec 27, 2026, Big Balls Sports
Data's free plan showed both goals of a match about 5 to 6 minutes earlier (#603). With a Big
Balls key, a match turns live as soon as either of them says so, and live scores come from Big
Balls. football-data.org still gives fixtures, matchweeks, kickoff times and the final score.
Scoring always uses football-data.org's final score.

football-data.org can also be late with full time: on Jan 1, 2027, by more than 20 minutes. So
when Big Balls says a match is over, the app shows it as full time (FT) at once. Its points wait
until football-data.org confirms the result.

1. Get a free key at [bigballsdata.com](https://bigballsdata.com/signup).
2. Add it as `BIGBALLS_API_KEY` in the GitHub `production` environment's secrets, and in
   **Vercel › Settings › Environment Variables** (Production). Redeploy.

While Big Balls gives a match's score, no match minute is shown: football-data.org's minute is
behind that score, and Big Balls sends none. When Big Balls fails or doesn't have a match, the app
uses football-data.org's score and minute, as without the key, but for 10 minutes after a goal it
doesn't go back to a lower score. When football-data.org fails,
opening a page still brings in live scores from Big Balls. The free plan allows 1,000
requests a day (2,000 if you sign up with GitHub). The app asks once a minute at most while a
match is on, plus the workflow every 5 minutes: about 70 an hour, so a full Saturday stays under
the limit. Once Big Balls has ended every match that is on, the app stops asking it. Big Balls' terms allow showing its data in the app, but not passing its raw data on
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
for picks, and the admin can change starting points in the app until that round locks. After that, **Change points** in the members
screen sets anyone's total at any time, for players who still pick outside the app.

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

#### Deleting one account

When someone asks you to delete their data, `db:delete-account` does the same as **Delete my
account** in Profile: it deletes the account with its picks, league places and sign-ins. It can't be
undone. Without `--yes` it only shows what would be deleted:

```sh
DATABASE_URL='<production URL>' pnpm --filter @kickoff/db db:delete-account --email sam@example.com
DATABASE_URL='<production URL>' pnpm --filter @kickoff/db db:delete-account --email sam@example.com --yes
```

If they are the only admin of a league with other players, it deletes nothing and names the league.
Someone else has to become an admin there first.

Backups made before the deletion still hold the account until they are deleted. **After restoring
one of them, run the command again.**

### 9. Deadline reminders

A timer on Cloudflare asks the app every hour to email players who still have picks to make. The
scheduled **Deadline reminders** workflow (`.github/workflows/reminders.yml`) asks too, as a
backup, because GitHub often starts scheduled workflows hours late. The app does the sending, and
each player gets at most one reminder per round, whoever asks.

First, the secret for the GitHub workflows:

1. Generate a secret: `openssl rand -base64 32`.
2. In Vercel, **Settings › Environment Variables**, add `JOBS_SECRET` with that value for
   **Production** only, then redeploy.
3. In GitHub, **Settings › Environments › production**: add the secret `JOBS_SECRET` (same value)
   and the variable `APP_URL` with the production address, e.g. `https://kickoff-club.vercel.app`.
4. Run it once by hand: **Actions › Deadline reminders › Run workflow**. It answers
   `{"sent":0,"failed":0}` when nobody is due. A 404 means the secret doesn't match.

Then the timer. It has a secret of its own, which opens only the reminders endpoint:

1. Generate another secret: `openssl rand -base64 32`.
2. In Vercel, add `REMINDERS_SECRET` with that value for **Production** only, then redeploy.
3. In Cloudflare, open **Workers & Pages** and choose **Create application › Create Worker**. Name
   it `kickoff-reminders` and choose **Deploy**.
4. Choose **Edit code**, replace everything with
   [`infra/reminders-timer/worker.js`](../infra/reminders-timer/worker.js), set `APP_URL` at the
   top to your address, and choose **Deploy**.
5. In the Worker's **Settings › Variables and Secrets**, choose **Add**. Set the type to
   **Secret**, the name to `REMINDERS_SECRET` and the value from step 1, then choose **Deploy**.
6. In **Settings › Triggers › Cron Triggers**, add `1 * * * *`: one minute past every hour.
7. After the next full hour, open the Worker's **Observability** page. It shows
   `Reminders: {"sent":0,"failed":0}` when nobody is due. An error says what to fix.

Cloudflare can take up to 15 minutes to start a new timer, and up to 30 to list its first runs under
**Settings › Trigger Events › View events**.

The **reveal job** (`/api/jobs/reveal`) uses the same secret and address. It has no schedule of
its own: the Live scores workflow calls it while matches are on, and the Sync fixtures workflow
after a sync that changed something. It locks each round at its deadline, opens the picks with
drand's public beacon, updates every pool's table and sends each player one "picks are open"
email (their picks if receipts are on, a link to everyone's if reveal alerts are on). Both
workflows skip it while nothing is on, so the database can sleep.

### 10. History import (optional)

Admins can turn their league's old table or picks into starting points, from screenshots or a CSV
of their old sheet (Manage › Settings › Import old results). Claude Haiku reads each one, for about
0.2¢. Without a key the option is hidden. The import closes when the league's first counted round
locks, except in a Home/Away league: there a newer table can still set everyone's total.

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

### 12. Database backups

The **Back up database** workflow (`.github/workflows/backup.yml`) saves an encrypted copy of the
whole database in Google Cloud Storage. Why it works this way:
[ADR 0015](adr/0015-back-up-the-database-to-google-cloud-storage.md).

| Copy        | When                                                                         |
| ----------- | ---------------------------------------------------------------------------- |
| `nightly`   | Every night at 08:23 UTC                                                     |
| `deadline`  | After a round's deadline, at the next Live scores or Sync fixtures run       |
| `migration` | Before a deploy that has new migrations. If the copy fails, the deploy stops |
| `manual`    | **Actions › Back up database › Run workflow**                                |

GitHub often runs scheduled workflows late, so a `deadline` copy can come some hours after the
deadline. The nightly copy is there if it doesn't come at all.

Each run restores its own dump into an empty Postgres and compares every table with the database
as it was at that moment. Only a dump that passes is uploaded. The **Check backups** workflow fails
when the newest copy is over 36 hours old.

Do these steps in order. Until they are done, the backup workflows fail, and so does a deploy
that has new migrations. Other deploys work.

1. **Google Cloud project.** In [Google Cloud Console](https://console.cloud.google.com), open the
   project used for Google sign-in, or make a new one, and link a billing account. This needs a
   card, even for free use.
2. **Budget alert.** In **Billing › Budgets & alerts**, add a budget of $1 a month. It sends an
   email; it doesn't stop charges.
3. **Bucket.** Open **Cloud Shell** (the `>_` button at the top of the console) and paste this,
   with your own project ID and a bucket name that nobody else has:

   ```sh
   PROJECT_ID='your-project-id'
   BUCKET='your-bucket-name'
   gcloud config set project "$PROJECT_ID"
   gcloud services enable storage.googleapis.com iam.googleapis.com sts.googleapis.com

   gcloud storage buckets create "gs://$BUCKET" --location=us-west1 \
     --default-storage-class=STANDARD --uniform-bucket-level-access --public-access-prevention \
     --retention-period=180d --soft-delete-duration=0

   echo '{"rule": [{"action": {"type": "Delete"}, "condition": {"age": 240}}]}' > lifecycle.json
   gcloud storage buckets update "gs://$BUCKET" --lifecycle-file=lifecycle.json
   ```

   Nothing in this bucket can be deleted or overwritten for 180 days, and copies are deleted
   after 240. **Don't lock the retention policy**: that can't be undone. The 180 days count from
   each copy's own date, so check that they cover the end of the season (`seasons.ends_on`) for the
   first copy. A copy from August needs about 300 days: before a full season, raise both numbers.
   The privacy policy names the 240 days (`apps/web/src/app/privacy/page.tsx`), so change it there too.

4. **Sign-in from GitHub.** In the same Cloud Shell. The number is this repository's ID, the `id`
   at `https://api.github.com/repos/momesgin/kickoff-club`:

   ```sh
   REPOSITORY_ID='1489189798'
   PROJECT_NUMBER="$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)')"
   POOL="projects/$PROJECT_NUMBER/locations/global/workloadIdentityPools/github"

   gcloud iam workload-identity-pools create github --location=global \
     --display-name='GitHub Actions'

   gcloud iam workload-identity-pools providers create-oidc kickoff-club --location=global \
     --workload-identity-pool=github \
     --issuer-uri='https://token.actions.githubusercontent.com' \
     --attribute-mapping='google.subject=assertion.sub,attribute.repository_id=assertion.repository_id' \
     --attribute-condition="assertion.repository_id == '$REPOSITORY_ID' && assertion.environment == 'production'"

   for ROLE in roles/storage.objectCreator roles/storage.objectViewer; do
     gcloud storage buckets add-iam-policy-binding "gs://$BUCKET" --role="$ROLE" \
       --member="principalSet://iam.googleapis.com/$POOL/attribute.repository_id/$REPOSITORY_ID"
   done

   echo "BACKUP_BUCKET: $BUCKET"
   echo "GOOGLE_WORKLOAD_IDENTITY_PROVIDER: $POOL/providers/kickoff-club"
   ```

   The two roles can add, list and read copies, but not delete or overwrite them. The last two
   lines print the values for step 6.

5. **Encryption key.** On your own computer (on a Mac, `brew install age`;
   [other systems](https://github.com/FiloSottile/age#installation)):

   ```sh
   age-keygen -o kickoff-club-backup-key.txt
   ```

   It prints the public key, which starts with `age1`. The file holds the private key. Keep it in a
   password manager **and** in one other safe place, then delete the file. **If it's lost, no copy
   can be opened.** Never put it in GitHub, Vercel or Google Cloud. Keep `BETTER_AUTH_SECRET` with
   it: it isn't in the database, and the stored OAuth signing keys are encrypted with it.

6. **GitHub.** In **Settings › Environments › production**, add:
   - the secret `DATABASE_URL_UNPOOLED`: the direct connection string, from the same place as
     `DATABASE_URL` in step 7. Its host name has no `-pooler`.
   - the variables `BACKUP_BUCKET`, `GOOGLE_WORKLOAD_IDENTITY_PROVIDER` and `BACKUP_PUBLIC_KEY`.
     These aren't secret, and can show in this repository's public logs.
7. **Emails.** In your own GitHub **Settings › Notifications › Actions**, turn on emails for
   failed workflows.
8. **First copy.** Run **Actions › Back up database › Run workflow**. The run's page shows the
   size. A season makes about 200 copies, so they fit in the free 5 GB if each is under 25 MB.
   Then run **Check backups** the same way.
9. **Restore drill.** Follow [Restore a backup](#restore-a-backup) up to the check, and write the
   date and the time it took in its table.

**Cost:** nothing is expected. Google gives
[5 GB, 5,000 writes and lists and 50,000 reads a month free](https://docs.cloud.google.com/free/docs/free-cloud-features)
in this region. Above that, storage costs about [$0.02 per GB a month](https://cloud.google.com/storage/pricing)
(checked Dec 28, 2026).

## Day to day

- **A migration in a PR** runs on that PR's preview branch first when the PR has the `preview`
  label. Keep migrations backwards compatible: the old deployment serves traffic while the new one
  builds.
- **A failed production deploy** leaves the previous one live. Fix forward with a new PR.
- **"Deployment rate limited"** in the Deploy workflow means Vercel's 100 deployments a day were
  used up, so the Deploy workflow failed and production stays on the last one that worked. The limit
  is a rolling 24 hours: later, merge the next PR or run **Actions › Deploy › Run workflow**, which
  takes the newest `main`. (**Re-run jobs** on an old run deploys that old commit again.) Every
  deployment counts, failed ones and preview builds included.
- **Deploy with the workflow, not from Vercel's dashboard.** A production build that finds new
  migrations stops when no backup was made for them.
- **If the Deploy workflow itself is broken,** the live version stays up. Revert the PR that added it
  (#624) on GitHub: that turns Vercel's own deploys of `main` back on, without the backup first.
- **Rolling back** code: **Deployments › … › Promote** on an older deployment. This doesn't undo
  migrations, which is why they must stay compatible.

## Restore a backup

Use this when data is lost or wrong and Neon's own history (6 hours on the Free plan) doesn't reach
back far enough. You need the private key, Docker and this repository. Always restore into a
**new** database, so the old one stays as it is until you are sure.

What you lose: everything saved after the copy was made. A round whose deadline has passed can't
be picked again. Fixtures and results come back with the next sync.

### 1. Get and open a copy

The names say when each copy was made (in UTC) and why. In Google Cloud Console, open the bucket
and download the copy you want. Then put the private key back in a file. On a Mac, copy the line that
starts with `AGE-SECRET-KEY-` in your password manager and type this, which doesn't show the key:

```sh
pbpaste > kickoff-club-backup-key.txt
```

Open the copy with it (`age` 1.3 or newer):

```sh
age --decrypt --identity kickoff-club-backup-key.txt --output copy.dump 2026-12-28T08-23-05Z-nightly.dump.age
```

`copy.dump` now holds everyone's emails and sign-ins, unencrypted. Delete it and the key file as
soon as you are done.

### 2. Restore it on your computer and check it

```sh
pnpm db:up
docker compose exec -T postgres createdb -U kickoff kickoff_restore
docker compose exec -T postgres pg_restore -U kickoff -d kickoff_restore \
  --no-owner --no-privileges --exit-on-error < copy.dump
```

No output from the last command means that it worked. Then open the app on this copy. The empty
`RESEND_API_KEY` makes sure that no email goes to a real player, and sign-in codes show in the
terminal instead:

```sh
DATABASE_URL='postgres://kickoff:kickoff@localhost:5432/kickoff_restore' RESEND_API_KEY= \
  pnpm --filter @kickoff/web dev
```

Sign in with your own email. Check a league's table, the picks of the last closed round and the
members. **A drill ends here:** go to [Clean up](#5-clean-up).

### 3. Restore it into a new production database

1. Stop the jobs that write: in **Actions**, open **Live scores**, **Sync fixtures** and
   **Deadline reminders**, and choose **… › Disable workflow** in each. In Cloudflare, delete the
   Cron Trigger of the `kickoff-reminders` Worker.
2. Create a new Neon database as in [step 2](#2-neon-database), but don't connect it yet. Copy its
   direct connection string (no `-pooler`), and restore into it:

   ```sh
   docker compose exec -T postgres pg_restore --dbname '<new direct URL>' \
     --no-owner --no-privileges --exit-on-error < copy.dump
   ```

### 4. Point everything at it

1. **Vercel:** disconnect the old database from the project and connect the new one for Production
   and Preview, so that `DATABASE_URL` and `DATABASE_URL_UNPOOLED` are the new ones.
   `BETTER_AUTH_SECRET` must stay the same.
2. **GitHub:** in the `production` environment, change the secrets `DATABASE_URL` and
   `DATABASE_URL_UNPOOLED`.
3. Run **Actions › Deploy › Run workflow**, and check the live app as in part 2.
4. Enable the three workflows again, add the Cron Trigger back, and run **Sync fixtures** by hand.
5. Delete again any account that was deleted after the copy was made: the copy brought it back. See
   [Deleting one account](#deleting-one-account).
6. Run **Back up database** by hand. Keep the old database until you are sure you don't need it.

Players can get an email a second time if it was first sent after the copy was made.

### 5. Clean up

```sh
docker compose exec -T postgres dropdb -U kickoff kickoff_restore
rm copy.dump *.dump.age kickoff-club-backup-key.txt
```

Check that the key is still in both safe places before you delete the file.

### Restore drills

| Date         | Copy                                            | Time it took                                    | Result                                            |
| ------------ | ----------------------------------------------- | ----------------------------------------------- | ------------------------------------------------- |
| Dec 28, 2026 | `2026-12-28T18-28-06Z-manual.dump.age`, 1.64 MB | About 12 minutes, up to the check on a computer | The table, picks and members matched the live app |
