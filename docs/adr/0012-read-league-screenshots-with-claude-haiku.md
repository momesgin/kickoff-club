# 0012. Read old league screenshots with Claude Haiku

- Status: Accepted
- Date: 2026-12-10

## Context

Pools that move to Kickoff Club already have weeks of history, and the only record is screenshots
of a Google Sheet shared in a group chat: picks grids (a row per player, Home or Away per match,
green when right) and standings tables. Mo chose screenshot import as the only import for now
(CSV waits). The reading must be cheap, never invent data, and leave the final word to the admin.

## Decision

`packages/import` reads each screenshot with one Messages API call to Claude Haiku 5.5, behind our
`ScreenshotReader` interface (ADR 0006). The answer is held to a JSON schema with structured
outputs, so it always parses. The model copies what it sees and nothing else: results come from
the fixtures feed, never from the green cells, and self-checks (row lengths, green cells that
disagree, repeated names, standings that don't add up) flag cells for the admin to review.
Images are read in memory and not stored.

## Alternatives considered

- **Sonnet or Opus**: in Mo's test on his league's 29 screenshots (Dec 8), Haiku read every
  standings table exactly and 98-99% of grid cells, for $0.033 in total. A larger model would cost
  20-40x more, and the checks plus the admin's review catch what Haiku misses.
- **OCR, then our own parsing**: free per page, but the grid's layout, colours and headers change
  between weeks; we'd own a fragile parser instead of a schema.
- **An agent with tools**: each screenshot is one independent extraction; a loop adds cost and
  nothing to check.
- **Keeping the images**: would let us re-read later, but holds other people's names and picks
  for no lasting reason. The parsed reading is kept until the admin confirms or discards it.

## Consequences

- Each reading is priced from its token usage in whole millionths of a cent, so per-pool and
  global spend caps can be added up exactly (the app enforces them).
- `ANTHROPIC_API_KEY` is a new secret on Vercel. Without it, import stays hidden.
- Tests replay recorded API answers through the SDK's `fetch` option; no test needs a key.
- A misread that the checks miss can still reach the review screen, so the admin's confirmation
  step is required, not optional.
