/**
 * The heading above a kickoff's match cards: "Sat 13 Dec · 12:30" for the first kickoff of a day,
 * only "15:00" for the later ones. Takes the kickoff's full label and the one above it on the page.
 */
export const kickoffHeading = (label: string, previous?: string): string => {
  const [date, time] = label.split(' · ');
  return time !== undefined && date === previous?.split(' · ')[0] ? time : label;
};
