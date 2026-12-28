/** One row of the round's progress, as `listRoundProgress` gives it. */
export interface ProgressInput {
  readonly membershipId: string;
  readonly userId: string | null;
  readonly name: string;
  readonly reminder: 'off' | 'day_before' | 'two_hours' | 'custom' | null;
  readonly picked: number;
  readonly remindedAt: Date | null;
}

/** What the viewer can do for a player who still has picks to make. */
export type RemindState = 'remind' | 'sent' | 'off' | 'you';

export interface StillToPick {
  readonly membershipId: string;
  readonly name: string;
  /** "No picks yet", "3 of 10 picked", "Reminders off · no picks yet". */
  readonly detail: string;
  readonly state: RemindState;
}

export interface MatchweekView {
  /** "7 of 12 players are in". */
  readonly inLine: string;
  readonly stillToPick: readonly StillToPick[];
  /** Players a "Remind all" would email. */
  readonly remindable: readonly string[];
}

const pickedLine = (picked: number, total: number) =>
  picked === 0 ? 'No picks yet' : `${String(picked)} of ${String(total)} picked`;

/**
 * Manage › Matchweek (Penpot `phone / manage-matchweek`): who is in and who still has picks to
 * make, from counts only. Imported rows can't pick, so they are left out. Each player can be
 * reminded by hand once a round, and only if they haven't turned reminders off.
 */
export const matchweekView = (
  players: readonly ProgressInput[],
  total: number,
  viewerId: string,
): MatchweekView => {
  const people = players.filter((player) => player.userId !== null);
  const done = people.filter((player) => player.picked >= total).length;

  const stillToPick = people
    .filter((player) => player.picked < total)
    .map((player): StillToPick => {
      let state: RemindState = 'remind';
      if (player.userId === viewerId) state = 'you';
      else if (player.remindedAt !== null) state = 'sent';
      else if (player.reminder === 'off') state = 'off';

      const picked = pickedLine(player.picked, total);
      let detail = picked;
      if (state === 'you') detail = `You · ${picked.toLocaleLowerCase('en-GB')}`;
      else if (state === 'sent') detail = `Emailed · ${picked.toLocaleLowerCase('en-GB')}`;
      else if (state === 'off') detail = `Reminders off · ${picked.toLocaleLowerCase('en-GB')}`;
      return { membershipId: player.membershipId, name: player.name, detail, state };
    });

  return {
    inLine: `${String(done)} of ${String(people.length)} ${people.length === 1 ? 'player is' : 'players are'} in`,
    stillToPick,
    remindable: stillToPick.filter((row) => row.state === 'remind').map((row) => row.membershipId),
  };
};

/** A WhatsApp message for the group, ready to send: the deadline and who still has to pick. */
export const groupNudgeUrl = ({
  roundTitle,
  deadline,
  names,
  picksUrl,
}: {
  readonly roundTitle: string;
  readonly deadline: string;
  readonly names: readonly string[];
  readonly picksUrl: string;
}): string => {
  const waiting = names.length > 0 ? ` Still to pick: ${names.join(', ')}.` : '';
  return `https://wa.me/?text=${encodeURIComponent(
    `${roundTitle} picks lock ${deadline}.${waiting} ${picksUrl}`,
  )}`;
};

/** A league's progress with the open round, as `loadRoundTurnout` gives it. */
export interface TurnoutInput {
  readonly total: number;
  readonly players: number;
  readonly complete: number;
  readonly stillToPick:
    | readonly { readonly membershipId: string; readonly name: string; readonly picked: number }[]
    | null;
}

export interface TurnoutView {
  /** "6 of 9 are in". */
  readonly inLine: string;
  /** Who still has picks to make; empty when everyone is in, or the league is too big to list. */
  readonly stillToPick: readonly {
    readonly membershipId: string;
    readonly name: string;
    /** "No picks yet", "3 of 10 picked", "You · no picks yet". */
    readonly detail: string;
  }[];
}

/** Who is in, for every player on a league's Picks tab before the deadline (#594). */
export const turnoutView = (turnout: TurnoutInput, viewerMembershipId: string): TurnoutView => ({
  inLine: `${String(turnout.complete)} of ${String(turnout.players)} ${turnout.complete === 1 ? 'is' : 'are'} in`,
  stillToPick: (turnout.stillToPick ?? []).map(({ membershipId, name, picked }) => {
    const line = pickedLine(picked, turnout.total);
    return {
      membershipId,
      name,
      detail:
        membershipId === viewerMembershipId ? `You · ${line.toLocaleLowerCase('en-GB')}` : line,
    };
  }),
});
