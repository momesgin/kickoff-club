# AI in Kickoff Club

Kickoff Club uses Claude in two directions:

- **Claude reads Kickoff Club.** An AI app such as Claude connects to the app's MCP server and
  reads your pools, picks, fixtures and the table, as you.
- **Kickoff Club calls Claude.** The app calls the Claude API to read old league screenshots and
  CSV files (history import) and to find team logos in an image. These calls have a spend cap.

A third part, a pool assistant that makes admin changes after the admin approves them (#370), is
being built. Its loop, tools, route and sheet are in; its evals are not yet.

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
    Route["/api/pools/[poolId]/assistant<br/>role, rate limit, stream"]
    Agent["packages/agent<br/>loop and tools"]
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
  Route --> Agent
  Agent -- "reads as the admin" --> DB
  Route --> Cap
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
- **Pool assistant:** 60 asks an hour for each person in each pool, and at most 8 model calls for
  each ask. Each call sends only the latest asks that fit in about 20K tokens, so a long
  conversation doesn't make every call cost more.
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

The pool assistant books each of its model calls against the same caps, with purpose `assistant`.

### The pool assistant's loop

The assistant (#370) is a small agent loop in `packages/agent`, built in parts:

1. **Model adapters** (`src/model.ts`, `src/adapters/`): the loop sees one `ModelAdapter`
   interface, never a provider's SDK. Claude is the first adapter, and a scripted model stands in
   for it in tests.
2. **The loop** (`src/loop.ts`): `runAgent()` sends the conversation and the tool list to the
   model, runs the tools it asks for one at a time, sends the results back, and repeats until the
   model answers. A tool that throws `ToolError` tells the model what went wrong, so it can try
   again. It stops at a set number of model calls for each ask, and books each call with a budget
   hook first.
3. **Read tools** (`src/tools/`): `createPoolReadTools()` gives the assistant the pool's rules,
   fixtures, table, revealed picks and members, for one pool only. No tool takes a pool id, so the
   model can't reach another pool, and only the pool's admins get the tools. Each tool wraps an
   action from `packages/pool-actions`, the same ones the MCP server uses, so the assistant sees
   what an admin sees in the app.
4. **Write tools only propose** (`src/tools/write.ts`): a write tool asks a pool action to work
   out the change with its before and after, and hands it to the admin. The model can't apply
   anything. Approve calls `applyChange()` from `packages/pool-actions`, which checks the admin
   again and that nothing changed since, then returns the inverse change, which is what Undo
   applies. The first write tool renames an imported player.
5. **The route** (`apps/web/src/lib/assistant/`): `POST /api/pools/[poolId]/assistant` takes the
   conversation so far and streams the ask's steps back, one JSON event per line: text, tool
   calls, tool results, proposals and `done`, which carries the conversation to send with the next
   ask. Admins get the read and write tools and co-admins the read tools; anyone else gets a 403.
   The browser keeps the conversation, so the server stores nothing until an Approve.
6. **Approve and Undo** (`apps/web/src/lib/assistant/approve.ts` and the Manage page's
   `assistant/actions.ts`): one server action applies the change on a card and returns the change
   that undoes it, which Undo sends back. Each one goes into the pool's Activity under the admin's
   name. Reject calls nothing, since nothing was written.
7. **The sheet** (the Manage page's `assistant/`): `conversation.ts` turns the route's events into
   what the sheet shows (asks, steps, text and cards) and is plain state with no React, so its
   tests need no browser. `AssistantPanel.tsx` is a native modal `<dialog>`: a sheet on phones and
   a panel on the right on wide screens. A floating button in the bottom corner of the Manage
   pages opens it, and fades out while the sheet is open. The next ask starts with a note of what the admin
   approved, rejected or undid, so the model knows what happened to its cards.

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

### The pool assistant

Set `ANTHROPIC_API_KEY` in `.env`, as for the import, then open **Manage** in a pool you admin
and press the button in the bottom corner. Leave the key out and the button is hidden.

## Evals

Unit tests check the loop and the tools with a scripted model. The evals (#397) check the other
half: that the real model picks the right tools for what admins ask, and proposes only the changes
they ask for. They live in `apps/web/src/lib/assistant/evals/`:

- `pool.ts` seeds one pool in a test database: a played matchweek, the next one, an admin, a
  co-admin, a player and two imported players.
- `cases.ts` lists the asks, with the tool calls and renames each one should lead to. A case
  checks what the assistant did, never the wording of its answer.
- `recordings/` holds the model's replies to each case, as JSON.

The evals run in three ways:

| Command                                  | Model                      | API key |
| ---------------------------------------- | -------------------------- | ------- |
| `pnpm test` (and CI)                     | replays the recordings     | no      |
| `pnpm --filter @kickoff/web eval:record` | asks it, saves its replies | yes     |
| `pnpm --filter @kickoff/web eval`        | asks it, saves nothing     | yes     |

A replay sends the recorded replies through the real loop, with the real tools on the seeded
pool, so CI checks the tools and the checks for free. Each recording keeps a fingerprint of the
instructions, the tool definitions and the ask. When any of them changes, the replay fails and
says to record again, since the model may now answer differently. A new recording costs a few
cents. Commit the changed files in `recordings/`, and read their diff: it shows how the model's
answers changed.

`eval:record` and `eval` use `ANTHROPIC_API_KEY` from the root `.env`. They work with any model
adapter, so trying another model or another AI company means changing the adapter in
`evals.test.ts`, then running `eval`.
