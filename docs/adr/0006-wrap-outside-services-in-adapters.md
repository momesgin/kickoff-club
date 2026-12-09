# 0006. Wrap outside services in adapters

- Status: Accepted
- Date: 2026-12-09

## Context

The app depends on several outside services: the database host, email, football data, drand,
auth and the Claude API. Free tiers, prices and APIs change, and we may need to switch provider
without rewriting the app.

## Decision

Each service sits behind an interface we own, with one implementation per provider in an
`adapters/` folder. App code depends on the interface only. An ESLint `no-restricted-imports`
rule blocks vendor SDK imports outside `adapters/`.

## Alternatives considered

- **Use vendor SDKs directly**: less code today, but a provider switch would touch every caller.

## Consequences

Switching provider means writing one adapter. Tests can use in-memory fakes of the interface
instead of mocking SDKs. The cost is a thin layer of extra code per service.
