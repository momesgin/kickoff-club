# 0003. Choose the application stack

- Status: Accepted
- Date: 2026-12-09

## Context

The app must cost nothing to run for a group of friends, scale to public use later, and use
technologies worth learning for a software engineering career: an SSR framework, Postgres, MCP
and agent harnesses.

## Decision

| Concern             | Choice                                                |
| ------------------- | ----------------------------------------------------- |
| Language            | TypeScript, strict                                    |
| Web framework       | Next.js (App Router, React Server Components)         |
| Hosting             | Vercel Hobby                                          |
| Database            | Postgres on Neon, accessed with Drizzle ORM           |
| Auth                | Decided in its own record with issue #9               |
| Email               | Resend with React Email templates                     |
| Fixtures and scores | football-data.org, synced by scheduled GitHub Actions |
| AI                  | Claude Agent SDK, our own MCP server, Resend MCP      |
| Tests               | Vitest and Testing Library; Playwright later          |
| Components          | Storybook                                             |

## Alternatives considered

- **Supabase instead of Neon**: a good all-in-one, but we only need Postgres. Neon's branching
  also allows a database per pull request later.
- **Prisma instead of Drizzle**: mature, but hides SQL behind its own query language. Drizzle
  reads like SQL, which suits learning Postgres properly.
- **Remix or SvelteKit**: capable, but Next.js is the most widely used SSR framework in job
  listings.

## Consequences

Every service has a free tier that pauses rather than bills when exceeded. Vercel Hobby is for
non-commercial use, so charging money would require a paid plan. The Claude API is the only paid
part, protected by prepaid credit and a hard spend cap (issue #50).
