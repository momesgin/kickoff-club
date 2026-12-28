# 0015. Back up the database to Google Cloud Storage

- Status: Proposed
- Date: 2026-12-28

## Context

Losing the production database would lose a league's picks, points and table for the season. The
only safety net was Neon's own history, 6 hours on the Free plan, and it goes if the Neon project
goes. We want copies outside Neon that nobody can read or delete by accident, a copy right before
every migration, and proof that a copy restores. The repository is public, so its logs and
artifacts are too.

## Decision

- **Copies are full `pg_dump` files in a private Google Cloud Storage bucket**, made by a GitHub
  Actions workflow every night, after each deadline and before migrations. GitHub signs in through
  Workload Identity Federation, so no Google key is stored. It can add, list and read copies, but
  not delete or overwrite them. The bucket keeps every copy for 180 days and deletes it after 240.
- **Each dump is encrypted with [age](https://github.com/FiloSottile/age) on the runner.** GitHub has
  the public key only. The private key stays with the owner, so nobody who gets into GitHub or
  Google Cloud can open a copy.
- **Each run restores its dump before uploading it**, into a Postgres without a network on the same
  runner. It compares the number of rows and a hash of every table with the database, read in the
  same snapshot as the dump. A dump that fails is not uploaded, so a stored copy is one that
  restored.
- **A workflow deploys `main`, not Vercel's Git integration.** It asks the production database which
  migrations are missing. If there are any, it makes a copy first, and only then deploys with the
  Vercel CLI, as previews already do. Migrations still run in Vercel's build (ADR 0010), so new
  code never goes live against an old schema.
- **The build refuses to migrate production without that copy.** The workflow passes the name of the
  newest migration it backed up for, and `db:migrate` checks it. This also stops a deploy from
  Vercel's dashboard that would skip the backup.
- **Providers sit behind adapters** in `packages/backup`: Postgres's tools, age and the storage. The
  backup script uses no npm package, so none runs next to the production secrets.

## Alternatives considered

- **Neon's longer history**: costs money, and is lost with the Neon project.
- **GitHub artifacts**: anyone can download them from a public repository, and they expire after 90
  days.
- **Back up in a separate workflow on push**: it would race Vercel's build, so a migration could run
  first.
- **Back up inside Vercel's build**: the build has no `pg_dump`, and would need Google access.
- **Run migrations in the workflow instead of the build**: then the new schema and the new code could
  go live far apart when Vercel's deploy fails or is rate limited.
- **Check only the number of rows after the restore**: it misses rows that changed.
- **A password instead of a key pair**: GitHub would hold it, so whoever got into GitHub could open
  every copy.

## Consequences

Deploys now depend on GitHub Actions and the Vercel token, also for production. A deploy with
migrations takes a few minutes longer, and stops when the backup fails. GitHub runs scheduled
workflows late, so the copy after a deadline can be hours late; the nightly one limits the loss.
The test restore proves the dump, not that the stored file can be opened: only a restore drill with
the private key does, so do one each season. If the private key is lost, no copy can be opened. A
deleted account stays in older copies until they expire.
