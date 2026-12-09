/**
 * What we add to the provider's teams: the name and short name we show, and kit colours (the
 * provider only gives colour names like "Red / White"). The away team switches to its backup
 * colour when the two main colours clash.
 */
export interface TeamDetails {
  readonly name: string;
  /** Fits a match row on a 320px phone, e.g. `Man Utd`. */
  readonly shortName: string;
  /** Upper-case `#RRGGBB`. */
  readonly mainColour: string;
  readonly backupColour: string;
}

/** Used for a team we have no details for yet, so the sync never stops on a new team. */
export const NEUTRAL_KIT = { mainColour: '#6B6B76', backupColour: '#FFFFFF' } as const;
