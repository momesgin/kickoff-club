# AI in Kickoff Club

Kickoff Club uses Claude in two directions:

- **Claude reads Kickoff Club.** An AI app such as Claude connects to the app's MCP server and
  reads your pools, picks, fixtures and the table, as you.
- **Kickoff Club calls Claude.** The app calls the Claude API to read old league screenshots and
  CSV files (history import) and to find team logos in an image. These calls have a spend cap.

A third part, a scheduled agent that writes a weekly recap (#49), is planned. It is marked
_planned_ below.

## Connect Claude to Kickoff Club

On Kickoff Club, open **Profile › Connected apps** and copy the address under **Connect an AI
app**. It is your Kickoff Club address followed by `/api/mcp`.

- **Claude (web, desktop or mobile):** in Claude, open **Settings › Connectors**, choose **Add
  custom connector**, paste the address and save. Then connect it: Kickoff Club asks you to sign
  in and press **Allow**.
- **Claude Code:** run `claude mcp add --transport http kickoff-club <address>`, then `/mcp` in
  Claude Code to sign in.
- **Other apps** that support remote MCP servers with OAuth work the same way.

Then ask things like "How am I doing in my pool?" or "Who picked Arsenal last week?".

The app can only read, and it sees what you see in Kickoff Club: no one's pick before it is
revealed. **Profile › Connected apps** lists each app with when you last used it, and
**Disconnect** stops it straight away. **Activity** there shows what each app read and when, for
the last 90 days.

## How the parts fit

```mermaid
flowchart LR
  subgraph "AI apps"
    ClaudeApp(("Claude app"))
  end

  subgraph "Vercel: apps/web"
    OAuth["Sign-in server<br/>/api/auth/oauth2/*"]
    Endpoint["/api/mcp<br/>token check, rate limit"]
    Server["packages/mcp-server<br/>6 read-only tools"]
    Import["History import<br/>Find team logos"]
    Cap["Spend cap<br/>book, call, settle"]
  end

  subgraph "GitHub Actions"
    Agent["apps/agent<br/>weekly recap (planned)"]
  end

  DB[("Postgres")]
  ClaudeAPI(["Claude API<br/>Haiku"])

  ClaudeApp -- "register, sign in, Allow" --> OAuth
  ClaudeApp -- "tool calls with access token" --> Endpoint
  Endpoint --> Server
  Server -- "reads as the person" --> DB
  Endpoint -- "activity log" --> DB
  OAuth --> DB
  Import --> Cap
  Cap -- "ai_spend" --> DB
  Cap --> ClaudeAPI
  Agent -. "planned" .-> ClaudeAPI
  Agent -. "planned" .-> Server
```

### The MCP server

`packages/mcp-server` builds the server; the web app serves it at `POST /api/mcp` (stateless
Streamable HTTP, JSON answers, a new server per request). Its six tools are listed in
[its README](../packages/mcp-server/README.md). Each tool is a thin layer over a read in
`packages/pool-actions`, which reads through the same queries as the app, with the person's id,
and refuses a pool they aren't an active member of, so it can never see more than they can.

`packages/pool-actions` is where each pool action is defined once: who may do it, what it reads or
changes, and the message for a problem the person can fix (`ActionError`). The MCP server, the
pool assistant and the app call these, so a rule changes in one place.

### Signing in (OAuth)

Better Auth's OAuth provider plugin is the sign-in server ([ADR 0009](adr/0009-sign-in-with-better-auth.md)).
An AI app finds it through `/.well-known/oauth-protected-resource` and
`/.well-known/oauth-authorization-server`, registers itself (dynamic client registration), sends
the person to sign in and to the **Allow** page (`/connect`), then gets an access token for
`/api/mcp`.

On each call, `/api/mcp` checks the token's signature and then that the person still has the app
connected, so **Disconnect** works at once rather than when the token expires.

### Limits and the activity log

- **Calls:** 30 a minute for each person in each app, counted in Postgres (`request_limits`) so
  every server instance shares the count.
- **Sign-in server:** 20 app registrations an hour and 60 token requests a minute from one IP
  address. These are loose because every app connected through claude.ai calls from Claude's
  servers.
- **Activity:** each tool call an app answers is saved in `app_activity`, with connects and
  disconnects. Rows older than 90 days are deleted.

### Calls to the Claude API, and the spend cap

History import and Find team logos call Claude Haiku through adapters in `packages/import`
([ADR 0012](adr/0012-read-league-screenshots-with-claude-haiku.md),
[ADR 0014](adr/0014-find-team-logos-in-one-image-with-claude-haiku.md)). Each call has a fixed
output limit. Before a call the app **books** the most it could cost in `ai_spend`; after it, the
row is **settled** to what it did cost. A call that would go over a cap is refused.

| Guard                 | Where                                | Default                   |
| --------------------- | ------------------------------------ | ------------------------- |
| Per pool, each month  | `POOL_MONTHLY_CENTS` in the web app  | $1                        |
| All pools, each month | `IMPORT_MONTHLY_BUDGET_CENTS`        | $4                        |
| Hard backstop         | Claude Console workspace spend limit | set when you make the key |

The recap agent (planned, #49) will book its runs against the same table, with a budget of its
own.

## Run it locally

### The MCP server on its own (stdio)

For an AI app on your computer, against the database in the root `.env`:

```sh
KICKOFF_USER_ID=<a user id> pnpm --filter @kickoff/mcp-server start:stdio
```

For data to read, `pnpm --filter @kickoff/db db:test-pool --admin you@example.com` makes a pool
with players and picks in every played week. Take your user id from `pnpm --filter @kickoff/db
db:studio` (the `users` table). Point the AI app's stdio command at the line above.

### The whole thing, with sign-in

1. Start the database and the app: `pnpm db:up`, then `pnpm dev`.
2. Connect an AI app to `http://localhost:3000/api/mcp`, for example
   `claude mcp add --transport http kickoff-local http://localhost:3000/api/mcp` in Claude Code.
   Apps that run in the cloud, such as claude.ai, can't reach `localhost`.
3. Sign in with an email code. Without `RESEND_API_KEY`, the email prints in the `pnpm dev`
   terminal.
4. Press **Allow**. Ask the app something, then open **Profile › Connected apps › Activity**.

### History import

Set `ANTHROPIC_API_KEY` in `.env` (from a Claude Console workspace with a low spend limit). Leave
it out and the import is hidden.

### The recap agent

_Planned with #49._
