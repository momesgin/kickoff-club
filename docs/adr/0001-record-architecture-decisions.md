# 0001. Record architecture decisions

- Status: Accepted
- Date: 2026-12-09

## Context

Choices made early, such as the stack, the repo layout and how picks stay secret, shape everything
after them. Without a record, the reasons get lost, and later changes either repeat old debates or
undo good decisions by accident.

## Decision

Keep short architecture decision records (ADRs) in `docs/adr/`, one file per decision, numbered
in order. A record is never edited after it's accepted; a new record supersedes it instead.

## Alternatives considered

- **Explain decisions only in PR descriptions**: PRs explain the how, but they're hard to find
  later and scattered across many pages.
- **A wiki**: lives outside the code, so it isn't reviewed with the change and drifts out of date.

## Consequences

Each significant decision costs a page of writing. In return, a new contributor (or an AI agent)
can learn why the system looks the way it does in a few minutes.
