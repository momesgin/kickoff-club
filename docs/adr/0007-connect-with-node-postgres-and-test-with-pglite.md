# 0007. Connect with node-postgres and test with PGlite

- Status: Accepted
- Date: 2026-12-09

## Context

ADR 0003 picked Neon for hosting and Drizzle for queries. Drizzle still needs a driver, and the
choice decides how tied we are to Neon. Tests also need a database that is real Postgres, fast
and thrown away after each run, on laptops without Docker and in CI.

## Decision

- The app connects with **node-postgres** (`pg`), the standard Postgres driver. Neon, Supabase,
  RDS and the local Docker database all accept it, so changing host is a change of connection
  string. It lives in `packages/db/src/adapters/node-postgres.ts`.
- Unit tests use **PGlite**, a full Postgres compiled to WebAssembly that runs in-process. Every
  test file gets a fresh, migrated database in memory.
- The node-postgres adapter itself is tested against a real Postgres when `TEST_DATABASE_URL` is
  set. CI starts one as a service container for the unit test job.
- The rest of the code uses Drizzle's driver-neutral `PgDatabase` type (exported as `Database`),
  so it runs unchanged on either adapter.

## Alternatives considered

- **Neon's serverless driver** (`@neondatabase/serverless`): queries over HTTP, a little faster
  from serverless functions, but only works with Neon. We can add it later as a second adapter
  if connection time becomes a problem.
- **postgres.js**: a good driver, but node-postgres is more widely used and better documented with
  Drizzle and PGlite.
- **Testcontainers** for every test: real Postgres everywhere, but it needs Docker running and adds
  seconds to every test file.
- **Mocking the database**: fast, but tests would check our mocks instead of real SQL.

## Consequences

Tests run anywhere with `pnpm test`. PGlite currently tracks Postgres 17 while Neon and Docker run
18, so a feature new in 18 would only show up in the real-server tests. On Vercel each function
instance keeps a small pool (5 connections by default); Neon's pooled connection string absorbs
that.
