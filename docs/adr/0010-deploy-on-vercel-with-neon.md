# 0010. Deploy on Vercel with Neon

- Status: Accepted
- Date: 2026-12-09

## Context

The app needs a production site, a preview of every pull request, and a Postgres database for
each. ADR 0003 picked Vercel and Neon. This records how they fit together: where the database
for a preview comes from, when migrations run, and how sign-in works on addresses that change
with every deployment.

## Decision

- **Vercel builds `apps/web`** (the project's root directory). Every pull request gets a preview
  deployment and a comment with its address from Vercel's GitHub app; `main` deploys to
  production.
- **Neon is added through the Vercel Marketplace integration**, with a database branch per
  preview. Each preview gets its own copy of the production database (copy-on-write, so it is
  instant and costs almost nothing), and the integration sets `DATABASE_URL` (pooled) and
  `DATABASE_URL_UNPOOLED` (direct) for it.
- **Migrations run in the build** (`vercel.json`): `db:migrate`, then `next build`. A failed
  migration fails the deploy, so new code never goes live against an old schema. Migrations use
  the direct connection, because a connection pooler can drop the session state they rely on.
  On a preview they run against that preview's branch, never production.
- **Migrations must be backwards compatible** with the code that is live while they run (add a
  column, deploy code that uses it; drop a column only after no code reads it). The old deployment
  keeps serving for the minute the new one takes to build.
- **The app's address comes from Vercel.** `BETTER_AUTH_URL` is optional on Vercel: production
  uses its domain, a preview uses its branch address, and the deployment's own address is also
  trusted, so the sign-in CSRF check accepts both.
- **Functions run in Portland, Oregon (`pdx1`)** next to the Neon database (AWS `us-west-2`),
  close to the players in Vancouver. Every page talks to the database, so the two must sit together.
  Another deployment picks its own pair: see "Choose a region" in `docs/deployment.md`.
- **Idle connections are released** before Vercel suspends an instance (`attachDatabasePool`,
  through `lib/hosting`), and the pool lets unused connections go after 5 seconds.

## Alternatives considered

- **Migrate from a GitHub Action after merge**: runs separately from the deploy, so the new code can
  go live before the migration finishes (or after it fails). Also needs the production database
  password in GitHub.
- **One shared database for previews**: a preview's migration would change the schema under
  other previews, and test data would mix.
- **Neon's own integration (Neon-managed)**: same result, but a second account and bill to look
  after. The Vercel-managed one is created and billed inside Vercel.
- **Neon's serverless driver** instead of node-postgres: ADR 0007 already covers this. A normal pool
  with `attachDatabasePool` works well on Vercel's Fluid compute.

## Consequences

Preview branches are deleted when Vercel deletes the preview deployment, which by default is
months later; we may shorten Vercel's retention. Previews can't use Google sign-in, because
Google needs every redirect address registered in advance; leave the Google variables unset for
previews and email codes still work. Each preview's emails are real, so previews share the
production Resend key.
