import { findMemberName, listPoolMembers, renamePlaceholder } from '@kickoff/db';
import { z } from 'zod';

import { ToolError } from '../loop.ts';
import { defineTool } from './define.ts';
import { adminRole, NotPoolAdminError } from './pool.ts';

import type { AgentTool } from '../loop.ts';
import type { PoolToolsOptions } from './pool.ts';
import type { ActivityDetails, Database } from '@kickoff/db';

/** A display name, as the Members tab takes it: trimmed, single spaces, 1 to 30 characters. */
const playerName = z
  .string()
  .transform((name) => name.trim().replace(/\s+/g, ' '))
  .pipe(z.string().min(1).max(30));

/**
 * A change the assistant can propose. Plain JSON, so it can go to the browser and come back with
 * Approve: it is checked again there, and it can't do more than the admin could from Manage.
 */
export const changeSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('rename_player'),
    membershipId: z.uuid(),
    from: playerName,
    to: playerName,
  }),
]);

export type Change = z.infer<typeof changeSchema>;

/** What the approval card shows: one line, and each value before and after. */
export interface Proposal {
  readonly change: Change;
  readonly summary: string;
  readonly rows: readonly {
    readonly label: string;
    readonly before: string;
    readonly after: string;
  }[];
}

export interface WriteToolsOptions extends PoolToolsOptions {
  /** Hands a proposal to the admin. Nothing is written until they approve it. */
  readonly propose: (proposal: Proposal) => Promise<void>;
}

/**
 * The assistant's write tools for one pool (#377). They only propose: each works out the change
 * and its before and after, and hands it to `propose`. Each person gets only the tools for what
 * they may do from Manage, so a co-admin gets none of the admin-only ones.
 */
export const createPoolWriteTools = async ({
  db,
  userId,
  poolId,
  propose,
}: WriteToolsOptions): Promise<AgentTool[]> => {
  const role = await adminRole(db, userId, poolId);
  if (role !== 'admin') return [];

  return [
    defineTool({
      name: 'rename_player',
      description:
        'Proposes a new name for an imported player, someone from the pool’s history who has not joined the app. The admin approves it before anything changes.',
      input: z.object({
        player: z.string().describe('The imported player’s name now, as members lists it'),
        newName: playerName.describe('The new name, 30 characters at most'),
      }),
      run: async ({ player, newName }) => {
        const wanted = player.trim().toLowerCase();
        const found = (await listPoolMembers(db, poolId)).filter(
          (member) => member.userId === null && member.name.toLowerCase() === wanted,
        );
        const [member] = found;
        if (!member) {
          throw new ToolError(`No imported player is called ${player}. Use members to see them.`);
        }
        if (found.length > 1)
          throw new ToolError(`More than one imported player is called ${player}.`);
        if (member.name === newName) throw new ToolError(`${member.name} already has that name.`);

        const summary = `Rename ${member.name} to ${newName}`;
        await propose({
          change: {
            kind: 'rename_player',
            membershipId: member.membershipId,
            from: member.name,
            to: newName,
          },
          summary,
          rows: [{ label: 'Name', before: member.name, after: newName }],
        });
        return {
          proposed: summary,
          note: 'Nothing has changed yet. The admin will approve or reject it.',
        };
      },
    }),
  ];
};

/** Why an approved change could not be made, in words for the admin. */
export class ChangeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ChangeError';
  }
}

export interface ApplyChangeInput {
  readonly poolId: string;
  /** The person who pressed Approve or Undo. */
  readonly userId: string;
  /** As it came back from the browser: checked again here. */
  readonly change: unknown;
  readonly now: Date;
}

export interface AppliedChange {
  /** The change that puts it back: Undo applies it. */
  readonly undo: Change;
  /** The line for the pool's activity log, under the admin's name. */
  readonly activity: ActivityDetails;
}

/**
 * Makes an approved change (#377). It checks the person is still the pool's admin, and that what
 * the change starts from is still true, so an old proposal can't overwrite a newer edit.
 */
export const applyChange = async (
  db: Database,
  { poolId, userId, change, now }: ApplyChangeInput,
): Promise<AppliedChange> => {
  const parsed = changeSchema.safeParse(change);
  if (!parsed.success) throw new ChangeError('That change is not valid.');
  if ((await adminRole(db, userId, poolId)) !== 'admin') throw new NotPoolAdminError();

  const { membershipId, from, to } = parsed.data;
  if ((await findMemberName(db, poolId, membershipId)) !== from) {
    throw new ChangeError('That player has changed in the meantime.');
  }
  if (!(await renamePlaceholder(db, { poolId, membershipId, name: to, now }))) {
    throw new ChangeError('That player has changed in the meantime.');
  }
  return {
    undo: { kind: 'rename_player', membershipId, from: to, to: from },
    activity: { kind: 'placeholder_renamed', from, to },
  };
};
