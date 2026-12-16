import type { MemberKind } from '@kickoff/ui';

/** The most starting points a player can bring: far more than a season gives. */
export const maxStartingPoints = 9999;

/** Checks the starting points typed in Manage › Members (#443): a whole number, 0 or more. */
export const parseStartingPoints = (
  raw: FormDataEntryValue | null,
): { ok: true; value: number } | { ok: false; error: string } => {
  const text = typeof raw === 'string' ? raw.trim() : '';
  if (!/^\d+$/.test(text)) return { ok: false, error: 'Enter a whole number, 0 or more.' };
  const value = Number(text);
  if (value > maxStartingPoints)
    return { ok: false, error: `Use ${maxStartingPoints.toLocaleString('en-GB')} or fewer.` };
  return { ok: true, value };
};

/** What the Members page knows about one row on the pool's table. */
export interface MemberInput {
  readonly membershipId: string;
  readonly userId: string | null;
  readonly name: string;
  readonly role: 'admin' | 'co_admin' | 'player';
  readonly status: 'pending' | 'active' | 'left';
  readonly joinedAt: Date | null;
  readonly leftAt: Date | null;
  /** Their total now, starting points included. */
  readonly totalPoints: number;
  /** Points brought from before the pool's first counted round (#443). */
  readonly startingPoints: number;
  /** How many of their picks came from an import. */
  readonly importedPicks: number;
}

/** Things the viewer may do to a member, shown in that member's ⋮ sheet. */
export type MemberAction =
  | 'starting-points'
  | 'make-co-admin'
  | 'remove-co-admin'
  | 'make-admin'
  | 'remove'
  | 'merge'
  | 'rename'
  | 'remove-imports'
  | 'delete';

export interface MemberView {
  readonly membershipId: string;
  readonly name: string;
  readonly meta: string;
  readonly kind: MemberKind;
  readonly you: boolean;
  /** The sheet's subtitle: "Player · 83 pts · joined 1 Dec". */
  readonly summary: string;
  readonly startingPoints: number;
  readonly importedPicks: number;
  readonly actions: readonly MemberAction[];
}

const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const pts = (points: number) => `${String(points)} ${points === 1 ? 'pt' : 'pts'}`;
const roleName = { admin: 'Admin', co_admin: 'Co-admin', player: 'Player' } as const;

/**
 * The Members list (Penpot `phone / manage-members`): a line under each name and what the viewer
 * may do. The admin can change roles, hand over the pool and remove anyone but themselves; a
 * co-admin can remove players. Placeholders (players not on the app yet) are the admin's alone:
 * merge into a player who joined, rename or delete. Only the admin can remove anyone's imported
 * picks, to import them again (#301). Until the first counted round locks, the admin and co-admins
 * can set anyone's starting points, their own included (#443). Otherwise people who left have no
 * actions. Once the season is over the pool is read-only, so nobody has any (#412).
 */
export const membersView = (
  members: readonly MemberInput[],
  viewer: { readonly userId: string; readonly role: 'admin' | 'co_admin' },
  {
    readOnly = false,
    startingPointsOpen = false,
  }: { readonly readOnly?: boolean; readonly startingPointsOpen?: boolean } = {},
): readonly MemberView[] =>
  members.map((member) => {
    const you = member.userId === viewer.userId;
    const placeholder = member.userId === null;
    const left = member.status === 'left';

    let kind: MemberKind = 'player';
    if (left) kind = 'left';
    else if (placeholder) kind = 'placeholder';
    else if (member.role === 'co_admin') kind = 'co-admin';

    let meta = pts(member.totalPoints);
    if (left) {
      meta = `${member.leftAt ? `Left on ${day.format(member.leftAt)}` : 'Left'} · ${pts(member.totalPoints)} kept`;
    } else if (placeholder) meta = `Not joined yet · ${pts(member.totalPoints)}`;
    // The row already says "(you)", and co-admins carry a badge.
    else if (member.role === 'admin') meta = `Admin · ${meta}`;

    const summary = [
      placeholder ? 'Not joined yet' : left ? 'Left' : roleName[member.role],
      pts(member.totalPoints),
      ...(member.startingPoints > 0 ? [`started on ${pts(member.startingPoints)}`] : []),
      ...(member.joinedAt && !left && !placeholder
        ? [`joined ${day.format(member.joinedAt)}`]
        : []),
    ].join(' · ');

    const actions: MemberAction[] = [];
    if (!readOnly && startingPointsOpen && !left) actions.push('starting-points');
    const admin = viewer.role === 'admin' && !readOnly;
    if (!readOnly && !you && !placeholder && !left && member.role !== 'admin') {
      if (admin) {
        actions.push(member.role === 'co_admin' ? 'remove-co-admin' : 'make-co-admin');
        actions.push('make-admin', 'remove');
      } else if (member.role === 'player') actions.push('remove');
    }
    if (placeholder && admin) actions.push('merge', 'rename');
    if (member.importedPicks > 0 && admin) actions.push('remove-imports');
    if (placeholder && admin) actions.push('delete');

    return {
      membershipId: member.membershipId,
      name: member.name,
      meta,
      kind,
      you,
      summary,
      startingPoints: member.startingPoints,
      importedPicks: member.importedPicks,
      actions,
    };
  });
