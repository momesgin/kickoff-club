# Database

Postgres, defined in TypeScript with Drizzle in [`packages/db/src/schema`](../packages/db/src/schema)
and changed only through generated SQL migrations in
[`packages/db/migrations`](../packages/db/migrations). This page explains the shape of the data;
the schema files are the source of truth.

## Entities

```mermaid
erDiagram
    competitions ||--o{ seasons : "has"
    seasons ||--o{ rounds : "has"
    rounds ||--o{ matches : "groups"
    teams ||--o{ matches : "plays home"
    teams ||--o{ matches : "plays away"
    matches ||--o| results : "scores"
    seasons ||--o{ pools : "is picked in"
    pools ||--|| pool_rules : "scores by"
    rounds |o--o{ pool_rules : "counts from"
    users |o--o{ pools : "created"
    pools ||--o{ memberships : "has"
    users |o--o{ memberships : "holds"
    pools ||--o{ pool_email_invites : "invited by email"
    memberships ||--o{ picks : "makes"
    matches ||--o{ picks : "is picked in"
    memberships ||--o{ reminders_sent : "was reminded"
    rounds ||--o{ reminders_sent : "for"
    memberships ||--o{ reveal_emails_sent : "was told"
    rounds ||--o{ reveal_emails_sent : "for"
    memberships ||--o{ manual_reminders_sent : "was reminded by an admin"
    rounds ||--o{ manual_reminders_sent : "for"
    pools ||--o{ round_standings : "ranks"
    rounds ||--o{ round_standings : "after"
    memberships ||--o{ round_standings : "places"
    pools ||--o{ pool_team_logos : "shows"
    teams ||--o{ pool_team_logos : "has a logo in"
    pools ||--o| pool_logos : "has a logo"

    competitions {
        uuid id PK
        text slug UK
        text name
        text round_label "Matchweek, Round, Gameweek"
        text external_id UK "fixtures API code"
    }
    seasons {
        uuid id PK
        uuid competition_id FK
        text name "2026/27"
        date starts_on
        date ends_on
    }
    rounds {
        uuid id PK
        uuid season_id FK
        int number
        timestamptz closes_by "earliest deadline of a saved pick"
        timestamptz locked_at "deadline, once passed"
    }
    teams {
        uuid id PK
        text name
        text short_name
        text code "ARS"
        text main_colour "#RRGGBB"
        text backup_colour "#RRGGBB"
    }
    matches {
        uuid id PK
        uuid round_id FK
        uuid home_team_id FK
        uuid away_team_id FK
        timestamptz kickoff_at
        match_status status
        boolean ended "live, over but not confirmed"
    }
    results {
        uuid match_id PK, FK
        int home_score
        int away_score
        match_side outcome "generated from the score"
    }
    reminders_sent {
        uuid membership_id PK, FK
        uuid round_id PK, FK
        timestamptz sent_at "at most one reminder per player per round"
    }
    reveal_emails_sent {
        uuid membership_id PK, FK
        uuid round_id PK, FK
        timestamptz sent_at "at most one picks-open email per player per round"
    }
    manual_reminders_sent {
        uuid membership_id PK, FK
        uuid round_id PK, FK
        timestamptz sent_at "at most one Remind from an admin per player per round"
    }
    round_standings {
        uuid round_id PK, FK
        uuid membership_id PK, FK
        uuid pool_id FK
        int round_points
        int correct
        int wrong
        int missed
        int total_points
        int rank "shared on equal points"
    }
    users {
        uuid id PK
        text name "max 30"
        text email UK "lower case"
        text time_zone
        bool receipt_emails
        reminder_timing reminder "off, day_before, two_hours"
        bool reveal_alerts
        bool weekly_recap
    }
    pools {
        uuid id PK
        uuid season_id FK
        text name "max 40"
        text prize_note
        text invite_code UK
        uuid created_by FK
    }
    pool_rules {
        uuid pool_id PK, FK
        pick_style pick_style
        int points_per_correct_pick
        int missed_pick_points
        uuid starts_from_round_id FK
        timestamptz locked_at
    }
    memberships {
        uuid id PK
        uuid pool_id FK
        uuid user_id FK "null for an imported placeholder"
        text placeholder_name
        membership_role role
        membership_status status
    }
    picks {
        uuid id PK
        uuid membership_id FK
        uuid match_id FK
        text ciphertext "timelock sealed"
        bigint drand_round
        match_side side "null until revealed"
        timestamptz revealed_at
    }
```

Sign-in adds four more tables (`sessions`, `accounts`, `verifications`, `rate_limits`), left out of
the diagram. Their columns follow Better Auth's conventions (ADR 0009), and only the auth adapter
uses them.

## How it fits the product

- **Generic names.** Competition, season, round and match rather than league, matchweek and
  fixture, so other competitions fit without a schema change. What a round is called on screen
  comes from `competitions.round_label`.
- **Competition data is shared.** One copy of every season, round, team and match, synced from the
  fixtures API (`external_id` columns), whichever pools use it.
- **Pools hold no money.** The prize is a note. Rules live in their own table and lock when the
  pool's first round kicks off.
- **Placeholders.** An import, or the admin, can create a membership with only a name and starting
  points. When that person joins, the admin merges it into theirs and the starting points move.
  Starting points lock with the rules, except in a home/away league: there the admin can set a
  player's total at any time, and the difference goes into their starting points.
- **Joining.** The invite link or code lets new players in at once. With `pools.join_approval` on, the
  admin approves each one. Someone who left, was removed or was declined always waits for approval.
- **Email invites.** `pool_email_invites` holds an address an admin invited until it is used or
  cancelled. Signing in with that address, verified, joins the pool without approval.
- **Sealed picks.** A pick arrives as timelock ciphertext. `side` stays null until the reveal at the
  deadline fills it in (ADR 0004). Check constraints make sure a pick is either sealed or revealed,
  and that `side` and `revealed_at` are set together.
- **Deadlines.** A round closes at its first kickoff among the matches that will be played, or at
  `rounds.closes_by`, whichever is earlier. Saving a pick sets `closes_by` to the deadline it is
  sealed to, and only ever moves it earlier, so a postponed first match can't let players pick
  after saved picks open (ADR 0011). It is null, and the deadline follows the fixtures, until
  someone saves a pick. `roundWindow` in `@kickoff/core` is the one place that works this out.
- **Locking and revealing.** At a round's deadline the reveal job records it in
  `rounds.locked_at`, so the round stays locked even if its first match is postponed later, then
  opens the picks. It never opens a pick of a round that isn't locked.
- **Tables are a cache.** `round_standings` holds every pool's table after each round, rebuilt
  from the picks and results whenever a result changes. Movement and form come from earlier rounds'
  rows. Rounds count only once all their picks are open.
- **Team logos.** `pool_team_logos` holds a logo a pool's admin uploaded for a team, shown only in
  that pool in place of the shirt. Each is a small PNG or WebP the browser drew (64 KB at most,
  checked in the database too), kept in Postgres (ADR 0013).
- **Pool logos.** `pool_logos` holds a picture a pool's admin uploaded as the pool's logo, one per
  pool, kept the same way as team logos. A pool with no row shows its competition's default: a
  trophy (on dark purple for the Premier League).
- **Postponed matches** keep their round and their picks; the picks count when the match is played.
- **Deleting an account** deletes that person's memberships and picks. Pools they created stay,
  with `created_by` cleared.

## Rules the database enforces

The app checks these too, but the database is the last line: a bug can't write data that breaks
them.

| Rule                                                   | How                                                                     |
| ------------------------------------------------------ | ----------------------------------------------------------------------- |
| A team never plays itself                              | `matches_teams_differ` check                                            |
| The outcome always matches the score                   | `results.outcome` is a generated column                                 |
| One pick per player per match                          | unique `(membership_id, match_id)`                                      |
| A person joins a pool at most once                     | partial unique index on `(pool_id, user_id)`                            |
| Display names 1 to 30 characters, pool names 1 to 40   | length checks                                                           |
| Kit colours are `#RRGGBB`                              | regex checks                                                            |
| Emails are stored in lower case, so they match exactly | `users_email_lowercase` and `pool_email_invites_email_lowercase` checks |
| An address is invited to a pool at most once           | unique `(pool_id, email)` on `pool_email_invites`                       |
| No pick is saved after kickoff                         | `saveSealedPick` checks inside a transaction                            |

## Changing the schema

1. Edit the table files in `packages/db/src/schema`.
2. `pnpm --filter @kickoff/db db:generate --name=<what_changed>` writes a new SQL migration.
   Read it: it is what runs in production.
3. `pnpm --filter @kickoff/db db:migrate` applies it to your local database.

Never edit a migration that has been merged; add a new one.
