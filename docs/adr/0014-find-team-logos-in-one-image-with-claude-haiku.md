# 0014. Find team logos in one image with Claude Haiku

- Status: Proposed
- Date: 2026-12-12

## Context

Admins can upload one file per team (#211), but many have one picture with every team's logo in
it, such as a league poster or a screenshot (#212). Cutting 20 logos out by hand is slow. To
cut them out for the admin, something has to find where each logo is and which team it belongs
to. Many posters print the name by the badge; some show only the badge.

## Decision

Send a small copy of the image (long side 1568 px or less, about 1.15 MP) to Claude Haiku
through the same adapter and spend caps as the screenshot import (ADR 0006, 0012). It answers
with a box for each logo, in thousandths of the image, the team's name, and whether the name was
printed or recognised from the badge. The browser cuts each box out of its own full-size copy,
makes a plain background see-through, draws it like any uploaded logo, and sends the logos
through the usual check screen. Nothing is saved until the admin checks and saves.

## Alternatives considered

- **Cut a grid in the browser (option B on #212)**: free and private, but most posters aren't a
  neat grid and the admin would still type or pick every name.
- **Let the admin draw a box round each logo (option C on #212)**: no paid call, but slow on a
  phone and close to the work this feature is meant to save.
- **Save the image on the server and cut it there**: needs an image library on Vercel and keeps
  a full-size copy we don't need. The browser already has the file and a canvas.

## Consequences

- One paid call per image, at most a few tenths of a cent, booked against the pool's and the
  app's monthly caps, with a limit of 20 images per pool a day.
- Names recognised only from the badge can be wrong, so those rows say so on the check screen,
  and every row can be changed or left out before saving.
- The button shows only where image reading is turned on (`ANTHROPIC_API_KEY` set); file uploads
  work without it.
- A busy background (a photo) is kept as it is, so such logos show on a square.
