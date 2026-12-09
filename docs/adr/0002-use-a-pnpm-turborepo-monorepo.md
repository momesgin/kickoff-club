# 0002. Use a pnpm + Turborepo monorepo

- Status: Accepted
- Date: 2026-12-09

## Context

Kickoff Club has three things that run separately: the web app (Vercel), a scheduled agent
(GitHub Actions) and an MCP server used by Claude. All three need the same scoring rules and
database schema. The UI components also need a home of their own for Storybook and reuse.

## Decision

One repository with pnpm workspaces and Turborepo: `apps/` for things we deploy or run, and
`packages/` for shared code (`tokens`, `ui`, `core`, `db`, `email`, `mcp-server`, `config`).
Internal packages export TypeScript source and are compiled by whatever consumes them.

## Alternatives considered

- **A single Next.js app**: simplest at first, but the agent and MCP server would import code
  from inside the web app, and Storybook would have no clean home.
- **A slim monorepo with four workspaces**: less config, but email templates, tokens and the MCP
  server would be mixed into bigger packages. Splitting later is possible but noisier.
- **Separate repositories**: shared code would need publishing and versioning for every change.
- **npm or Yarn workspaces**: pnpm is faster and refuses imports of undeclared dependencies,
  which keeps package boundaries honest.

## Consequences

Turborepo caches tasks, so CI only reruns what changed. Boundaries between packages are explicit
in each `package.json`. The cost is more configuration up front, kept small by sharing TypeScript
and Vitest settings through `@kickoff/config`.
