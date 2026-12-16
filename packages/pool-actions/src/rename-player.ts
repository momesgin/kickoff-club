import { findMemberName, listPoolMembers, renamePlaceholder } from '@kickoff/db';
import { z } from 'zod';

import { requireOpenPool, requirePoolAdmin } from './admin.ts';
import { ActionError } from './context.ts';

import type { AppliedChange, Proposal } from './changes.ts';
import type { ActionContext } from './context.ts';

/** A display name, as the Members tab takes it: trimmed, single spaces, 1 to 30 characters. */
export const playerName = z
  .string()
  .transform((name) => name.trim().replace(/\s+/g, ' '))
  .pipe(z.string().min(1).max(30));

/** Renaming an imported player, as plain JSON that can go to the browser and come back. */
export const renamePlayerChange = z.object({
  kind: z.literal('rename_player'),
  membershipId: z.uuid(),
  from: playerName,
  to: playerName,
});

export type RenamePlayerChange = z.infer<typeof renamePlayerChange>;

/** Only the pool's admin renames players, as on the Members tab, and not once the season is over. */
const requireAdmin = async (context: ActionContext, poolId: string) => {
  if ((await requirePoolAdmin(context, poolId)) !== 'admin') {
    throw new ActionError('Only the league’s admin can rename a player.');
  }
  await requireOpenPool(context, poolId);
};

/**
 * Works out renaming an imported player, found by their name now. Writes nothing: the admin
 * approves the proposal first.
 */
export const proposeRenamePlayer = async (
  context: ActionContext,
  poolId: string,
  { player, newName }: { readonly player: string; readonly newName: string },
): Promise<Proposal> => {
  await requireAdmin(context, poolId);
  const to = playerName.safeParse(newName);
  if (!to.success) throw new ActionError('A name needs 1 to 30 characters.');

  const wanted = player.trim().toLowerCase();
  const found = (await listPoolMembers(context.db, poolId)).filter(
    (member) => member.userId === null && member.name.toLowerCase() === wanted,
  );
  const [member] = found;
  if (!member) throw new ActionError(`No imported player is called ${player}.`);
  if (found.length > 1) throw new ActionError(`More than one imported player is called ${player}.`);
  if (member.name === to.data) throw new ActionError(`${member.name} already has that name.`);

  return {
    change: {
      kind: 'rename_player',
      membershipId: member.membershipId,
      from: member.name,
      to: to.data,
    },
    summary: `Rename ${member.name} to ${to.data}`,
    rows: [{ label: 'Name', before: member.name, after: to.data }],
  };
};

/**
 * Makes an approved rename. It checks the person is still the pool's admin, and that the player
 * still has the old name, so an old proposal can't overwrite a newer edit.
 */
export const applyRenamePlayer = async (
  context: ActionContext,
  poolId: string,
  { membershipId, from, to }: RenamePlayerChange,
): Promise<AppliedChange> => {
  await requireAdmin(context, poolId);
  const changed = new ActionError('That player has changed in the meantime.');
  if ((await findMemberName(context.db, poolId, membershipId)) !== from) throw changed;
  const name = { poolId, membershipId, name: to, now: context.now() };
  if (!(await renamePlaceholder(context.db, name))) throw changed;
  return {
    undo: { kind: 'rename_player', membershipId, from: to, to: from },
    activity: { kind: 'placeholder_renamed', from, to },
  };
};
