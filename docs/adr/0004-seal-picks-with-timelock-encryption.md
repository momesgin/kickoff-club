# 0004. Seal picks with timelock encryption

- Status: Accepted
- Date: 2026-12-09

## Context

Players must not see each other's picks before the deadline (the first kickoff of the round).
That includes the pool admin, and it includes us as the people running the database. A promise
that "the server won't look" isn't enough: anyone with database access could read plain picks.

## Decision

Encrypt each player's picks in the browser with timelock encryption (`tlock-js`), using the
public [drand](https://drand.love) randomness network. Picks are encrypted to the drand round
that falls at the deadline. The server stores only ciphertext. Once drand publishes that round's
signature at the deadline, anyone, including our reveal job, can decrypt them. Before then,
nobody can.

## Alternatives considered

- **Encrypt with a server-held key**: whoever holds the key (us) could read picks early.
- **Commit-reveal (hash now, reveal later)**: players would have to come back after the deadline
  to reveal, and a player who doesn't reveal leaves the round incomplete.
- **Access control only**: protects against other players, not against database access.

## Consequences

What this protects against:

- Admins, other players and anyone with database access reading picks before the deadline.

What it doesn't protect against:

- Metadata: who has submitted, and when, is still visible.
- A modified web app that sends plain picks elsewhere. The code is public, which makes that
  visible, but players still trust the deployed app.
- drand being unavailable at the deadline. Decryption waits until the round is published; picks
  are never lost.

drand is run by a group of independent organisations and needs a threshold of them to cooperate
to produce a round early, so no single party can unlock picks. Encryption runs in the browser,
which adds `tlock-js` to the client bundle.
