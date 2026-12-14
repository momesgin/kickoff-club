# @kickoff/mcp-server

Kickoff Club as an [MCP](https://modelcontextprotocol.io) server, so an AI app can read your
pools, picks, fixtures and standings. Every tool is read-only and answers only for one person. Like
the app, it shows a pick's side, yours or another player's, only once the round has been revealed.

| Tool              | What it returns                                            |
| ----------------- | ---------------------------------------------------------- |
| `my_pools`        | The pools you play in, with their ids                      |
| `fixtures`        | A round's matches, with scores once played                 |
| `my_picks`        | Which matches you have picked, and the side once revealed  |
| `everyones_picks` | Every player's pick for each match, once revealed          |
| `standings`       | The pool's table after a round                             |
| `pool_rules`      | Scoring, deadlines and when the season starts for the pool |

Each tool is a thin layer over a read in [`@kickoff/pool-actions`](../pool-actions/README.md),
which the pool assistant uses too.

## Run it on your computer

Over stdio, against the database in the root `.env`. Set `KICKOFF_USER_ID` to the user to answer
for, then point your AI app at:

```sh
pnpm --filter @kickoff/mcp-server start:stdio
```

## On the web app

`POST /api/mcp` (stateless Streamable HTTP). AI apps sign in with OAuth (#48). How to connect
one, the limits and how it fits with the rest are in [docs/ai.md](../../docs/ai.md).
