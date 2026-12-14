# Architecture

Kickoff Club is a web app where friends pick a side for every match in a round. Picks are
encrypted in the browser so nobody can read them before kickoff, then revealed and scored
automatically. This page shows how the pieces fit. The reasons behind each choice are in the
[decision records](adr/).

> Status: the project is in its first milestone, so most boxes below are the planned design.
> This page is updated as each part is built.

## System overview

```mermaid
flowchart LR
  subgraph Browser
    UI["Web app<br/>(Next.js, React)"]
    Seal["Seal picks<br/>(timelock encryption)"]
  end

  subgraph Vercel
    Web["apps/web<br/>pages, server actions, API"]
    MCP["MCP endpoint<br/>(packages/mcp-server)"]
  end

  subgraph "GitHub Actions"
    Sync["packages/fixtures<br/>fixture sync (scheduled)"]
    Agent["apps/agent<br/>weekly recap"]
  end

  DB[("Postgres<br/>(Neon)")]
  Drand(["drand<br/>public randomness"])
  Football(["football-data.org"])
  Email(["Resend<br/>email"])
  Claude(["Claude API"])
  User(("Player"))
  ClaudeApp(("Claude app"))

  User --> UI
  UI --> Seal
  Seal -- "encrypt to deadline round" --> Drand
  UI -- "sealed picks" --> Web
  Web --> DB
  Web -- "receipts, reminders" --> Email
  Sync --> Football
  Sync --> DB
  Web -- "reveal after deadline" --> Drand
  ClaudeApp --> MCP
  MCP --> DB
  Agent --> Claude
  Agent -- "reads data" --> MCP
  Agent -- "sends recap" --> Email
```

## Workspaces

| Workspace               | Runs where            | Depends on                                          |
| ----------------------- | --------------------- | --------------------------------------------------- |
| `apps/web`              | Vercel                | `ui`, `tokens`, `core`, `db`, `email`, `mcp-server` |
| `apps/agent`            | GitHub Actions (cron) | `core`, `mcp-server`                                |
| `packages/ui`           | Browser               | `tokens`                                            |
| `packages/tokens`       | Build time            | nothing                                             |
| `packages/core`         | Anywhere              | nothing (pure logic, no I/O)                        |
| `packages/db`           | Server only           | `core`                                              |
| `packages/email`        | Server only           | `tokens`, `core`                                    |
| `packages/fixtures`     | GitHub Actions (cron) | `core`, `db`                                        |
| `packages/import`       | Server only           | nothing (Claude through its adapter)                |
| `packages/pool-actions` | Server only           | `db`                                                |
| `packages/mcp-server`   | Server only           | `db`, `pool-actions`                                |
| `packages/config`       | Tooling               | nothing                                             |

Dependencies only point down this list's layers: apps use packages, `core` uses nothing. That
keeps the domain logic testable without a database or a network.

## Life of a matchweek

```mermaid
sequenceDiagram
  autonumber
  participant P as Player's browser
  participant W as Web app
  participant D as Database
  participant R as drand
  participant F as football-data.org

  F->>D: Sync fixtures and kickoff times (scheduled job)
  P->>P: Pick a side for each match
  P->>P: Encrypt picks to the drand round at the deadline
  P->>W: Submit sealed picks
  W->>D: Store ciphertext only
  W-->>P: Receipt email with your own picks
  Note over D,R: Deadline (first kickoff) passes
  R-->>W: drand publishes the round's signature
  W->>D: Decrypt and store everyone's picks
  F->>D: Sync live and final scores
  W->>D: Score the round, update the table
```

## Where things live

- **Domain rules** (scoring, deadlines, pick validation): `packages/core`.
- **Anything that talks to a service** (database host, email, football data, drand, Claude): an
  adapter behind our own interface, so a provider can be swapped by writing one new adapter. See
  [ADR 0006](adr/0006-wrap-outside-services-in-adapters.md).
- **Data model**: tables, relationships and the rules Postgres enforces are in
  [database.md](database.md).
- **AI** (the MCP server, sign-in for AI apps, calls to Claude and the spend cap): [ai.md](ai.md).
- **Secrets**: environment variables in Vercel and GitHub, validated at startup. Never in the
  repository.
