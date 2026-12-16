/** The instructions sent with each screenshot. Tested on Mo's league's 29 screenshots (Dec 8). */
export const READ_SCREENSHOT_PROMPT = `This is a screenshot from a football picks league, shared in a group chat.
It is either a PICKS GRID (one row per player, one column per match, each cell says Home or Away,
cells shaded green mean the pick was correct) or a STANDINGS table (rank, name, points, often a record "won-lost").

Copy exactly what is shown. Do not guess or fix anything.
- Team names: as written, without "(Home)", "(Away)", "- who wins?".
- Player names: exactly as written, including case.
- A cell with no text is "blank". If you cannot read a cell, use "unreadable" and add a note to doubts.
- highlighted = the cell has a green background. has_result_colours = any cell is green.
- Standings: won and lost are null when the table shows no record; rank is null when no rank is shown.
- Leave the arrays that do not apply empty.
- Put anything odd (cropped columns, empty headers, duplicated rows) in doubts.`;

/** The instructions sent with an image of many team logos (#212). */
export const READ_LOGO_SHEET_PROMPT = `This image shows the logos (badges, crests) of many sports teams, for example a league poster.
Find every team logo and give its box and the team's name.

- box: the smallest rectangle around the logo itself, not its name or background panel. Give
  left, top, right and bottom in thousandths of the image's width and height, from 0 to 1000,
  measured from the top-left corner.
- name: the team name printed next to the logo, copied exactly. Then named_by is "printed".
  If no name is printed, the team you recognise from the badge, with named_by "badge".
  If you can't tell, use an empty name with named_by "badge".
- One entry per logo, top to bottom, left to right. Skip the league's own logo and sponsor logos.
- If the image has no team logos, kind is "other" and logos is empty.
- Put anything odd (logos cut off, names you couldn't read) in doubts.`;

/**
 * The instructions sent with a CSV file's text (#45), which comes after them. Checked by hand
 * on 6 layouts (Dec 14), not yet against Haiku. Standings tables added for #444.
 */
export const READ_CSV_PROMPT = `The <csv> below is a football picks league's file. It is either PICKS (players and the team
each picked to win) or STANDINGS (a league table: players and their points).
Layouts vary: a row per player, a row per pick, players across the top, or a form export.

kind: "picks", "standings", or "other" if it is neither. Leave the arrays that do not apply empty.
standings: each player once, name as written, with their total points as a whole number.
Use the total column, not a weekly one. Skip header, title and total rows.
matches: each match once, in the order first seen. home is the first team named, away the
second ("Arsenal v Everton", "Spurs - Arsenal", "ARS-EVE"). Team names as written, without
words like "GW12" or "who wins?".
players: each player once, name as written, with one pick per match in the order of matches:
- H: Home, H, 1, or the home team's name or short form
- A: Away, A, 2, or the away team's name or short form
- D: Draw, D, X
- -: empty, or no pick for that match
- ?: can't tell
Gather a player's picks from all their rows. If they picked a match twice, use the lower row.
Skip what isn't a pick: dates, emails, week numbers, points, totals, result or answer rows.
doubts: a short note for each ? pick, repeated pick or player, or skipped row. Do not guess.`;
