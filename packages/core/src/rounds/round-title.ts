/**
 * What a round is called: its own name when it has one, e.g. "Round of 16, 1st leg", otherwise the
 * competition's round label and its number, e.g. "Matchweek 14".
 */
export const roundTitle = (
  roundLabel: string,
  round: { readonly number: number; readonly name?: string | null },
): string => round.name ?? `${roundLabel} ${String(round.number)}`;
