/** The instructions sent with each screenshot. Tested on Mo's league's 29 screenshots (Dec 8). */
export const READ_SCREENSHOT_PROMPT = `This is a screenshot from a football picks league, shared in a group chat.
It is either a PICKS GRID (one row per player, one column per match, each cell says Home or Away,
cells shaded green mean the pick was correct) or a STANDINGS table (rank, name, record "won-lost", points).

Copy exactly what is shown. Do not guess or fix anything.
- Team names: as written, without "(Home)", "(Away)", "- who wins?".
- Player names: exactly as written, including case.
- A cell with no text is "blank". If you cannot read a cell, use "unreadable" and add a note to doubts.
- highlighted = the cell has a green background. has_result_colours = any cell is green.
- Leave the arrays that do not apply empty.
- Put anything odd (cropped columns, empty headers, duplicated rows) in doubts.`;
