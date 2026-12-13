# @kickoff/mcp-server

Kickoff Club as an [MCP](https://modelcontextprotocol.io) server, so an AI app can read your
pools, picks, fixtures and standings. Every tool is read-only and answers only for one person. It
never returns another player's pick, and your own pick's side only once it has been revealed.

| Tool         | What it returns                                            |
| ------------ | ---------------------------------------------------------- |
| `my_pools`   | The pools you play in, with their ids                      |
| `fixtures`   | A round's matches, with scores once played                 |
| `my_picks`   | Which matches you have picked, and the side once revealed  |
| `standings`  | The pool's table after a round                             |
| `pool_rules` | Scoring, deadlines and when the season starts for the pool |

## Run it on your computer

Over stdio, against the database in the root `.env`. Set `KICKOFF_USER_ID` to the user to answer
for, then point your AI app at:

```sh
pnpm --filter @kickoff/mcp-server start:stdio
```

## On the web app

`POST /api/mcp` (stateless Streamable HTTP). It needs the app's own sign-in for now; OAuth for AI
apps comes with #48.
