# 0011. Pin quicknet and bind each sealed pick to its row

- Status: Accepted
- Date: 2026-12-09

## Context

[ADR 0004](0004-seal-picks-with-timelock-encryption.md) chose timelock encryption with drand so
nobody can read a pick before the deadline. Building it raised the details that decide whether
that promise actually holds: which drand network, where its public key comes from, what exactly
gets encrypted, and what the server checks.

Who we defend against, from most to least likely:

- **Another player** who wants to copy a friend's picks or see them early.
- **The pool admin**, who can see the admin tools and activity log.
- **Us, or anyone with database access**, including a leaked backup.
- **A network attacker** between the browser and drand or our server.

## Decision

- **Network: drand quicknet**, the League of Entropy's mainnet for timelock (a round every 3
  seconds, `bls-unchained-g1-rfc9380`). Its chain hash, public key, genesis time and period are
  **pinned in `packages/core/src/sealing/chain.ts`**. They are never fetched, so a forged
  network response can't swap in a public key whose secret someone holds.
- **Round: the first one published at or after the deadline** (`roundAt`). Picks open within 3
  seconds of the deadline, never before it.
- **A deadline never moves later once a pick is saved for the round** (added December 2026, #641).
  Nobody can re-seal a pick to a later time without reading it, so a sealed pick opens at the
  deadline it was saved with. If the first match is then postponed or moved later, the round still
  closes at that time. Saving a pick records its deadline in `rounds.closes_by`, and the deadline is
  that time or the first kickoff, whichever is earlier. It can still move earlier. Without a saved
  pick it follows the fixtures. The server only takes picks for the round My picks shows, so nobody
  can fix a later round's deadline weeks ahead. If every match is postponed there is nothing to
  pick, and the round still locks at the time its saved picks open.
- **What's sealed: `v1:<membership id>:<match id>:<h|d|a>`.** Every pick has the same length, so
  the ciphertext's size can't reveal the side. The ids bind the pick to its database row: when
  it's opened, `openPick` rejects a ciphertext that names another player or match, so a sealed
  pick copied into someone else's row ("I'll have whatever Sam picked") is refused rather than
  counted.
- **One ciphertext per pick.** age encryption is randomised, so two identical picks produce
  different ciphertexts, and nobody can match a pick against a known one.
- **The server checks before storing** (`checkSealedPick`): the ciphertext must be sealed to
  quicknet and to exactly the deadline's round. A pick sealed to an earlier round would open
  before kickoff; a later round would hold up the reveal for everyone.
- **Opening checks the clock first** and fails with `TooEarlyError` before asking drand for a
  round that isn't published yet. `tlock-js` also verifies every beacon's signature against the
  pinned key before using it.
- **Library: `tlock-js`**, drand's own TypeScript implementation, behind our `Timelock` interface
  ([ADR 0006](0006-wrap-outside-services-in-adapters.md)).

## Alternatives considered

- **Fetch the chain info from drand at runtime**: one less constant to maintain, but the browser
  would trust whatever the network returned. Quicknet's key doesn't change, so pinning costs
  nothing.
- **One ciphertext per round with all of a player's picks**: fewer rows, but changing one pick
  would mean re-sealing all of them, and the row couldn't say which matches were picked.
- **Encrypt just `home` / `away`**: shorter, but the length differs by side, and nothing would
  stop a copied ciphertext from counting for someone else.
- **Let the deadline follow a postponed first match, and ask players to pick again**: a pick already
  sealed to the old time could be read by anyone with the database while others were still picking,
  and a player who didn't come back would lose their picks.
- **drand's default (chained) mainnet**: it can't be used for timelock encryption.

## Consequences

What this protects against:

- Other players, the admin, and anyone with the database or a backup reading a pick before the
  deadline round is published.
- A player copying someone else's sealed pick. The copy is detected when it's opened.
- A tampered drand response: a wrong beacon fails signature checks and can't decrypt anything.

What it doesn't protect against:

- **Who submitted, and when.** Membership, match and timestamps are visible. Only the side is
  hidden.
- **A changed web app.** If the deployed code sent plain picks somewhere else, encryption
  wouldn't help. The code is public, so that would be visible, but players trust the deployment.
- **The player's own device.** Malware or someone looking over their shoulder sees the pick.
- **Copying a pick after the reveal.** It's too late to matter, because the deadline has passed.
- **drand outages.** If quicknet stalls, picks stay sealed until it publishes the round. They are
  never lost, only late.
- **A future break of BLS12-381 or a collusion of the League of Entropy's threshold** of
  members. Both are outside what a picks app can defend against.

What the fixed deadline costs: when the first match is postponed, picks still close at the original
time, though the next match may be hours or days later.

To watch:

- `tlock-js` logs each beacon it fetches with `console.log`. Beacons are public, so nothing
  leaks, but server logs will show them.
- If quicknet is ever retired, a new ADR must pin its successor. Picks already sealed to quicknet
  still open with quicknet beacons.
