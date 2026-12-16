'use server';

import {
  addPlaceholder,
  answerJoinRequest,
  deletePlaceholder,
  findMemberName,
  handOverAdmin,
  listPlayerPools,
  mergePlaceholder,
  removeImportedPicks,
  removeMember,
  renamePlaceholder,
  setCoAdmin,
  setStartingPoints,
} from '@kickoff/db';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { getCurrentUser } from '../../../../../../lib/auth/server.ts';
import { database } from '../../../../../../lib/db.ts';
import { parseName } from '../../../../../../lib/onboarding/validate.ts';
import { finishedMessage, isPoolFinished } from '../../../../../../lib/pools/finished.ts';
import { logActivity } from '../../../../../../lib/pools/log-activity.ts';
import { parseStartingPoints } from '../../../../../../lib/pools/members.ts';
import { rescorePool } from '../../../../../../lib/pools/rescore.ts';

/**
 * The viewer's role in the pool, if they run it. The ids come from the page, so each action
 * checks again: a server action is a public endpoint.
 */
const roleIn = async (poolId: string) => {
  const user = await getCurrentUser();
  if (!user) redirect('/sign-in');
  const pool = (await listPlayerPools(database().db, user.id)).find(
    (candidate) => candidate.poolId === poolId,
  );
  return pool && pool.role !== 'player' ? { user, role: pool.role } : null;
};

const membersPath = (poolId: string) => `/pools/${poolId}/manage/members`;

/** Approves or declines a join request. Admins and co-admins both may. */
export async function answerRequestAction(
  poolId: string,
  membershipId: string,
  approve: boolean,
): Promise<void> {
  const viewer = await roleIn(poolId);
  if (!viewer) return;
  const { db } = database();
  const name = await findMemberName(db, poolId, membershipId);
  const done = await answerJoinRequest(db, { poolId, membershipId, approve, now: new Date() });
  if (done && name) {
    await logActivity(poolId, viewer.user.id, {
      kind: 'request_answered',
      name,
      approved: approve,
    });
  }
  revalidatePath(membersPath(poolId));
}

const memberActions = z.enum([
  'make-co-admin',
  'remove-co-admin',
  'make-admin',
  'remove',
  'remove-imports',
  'delete',
]);

/**
 * One of the actions in a member's ⋮ sheet. Returns false when it didn't apply (no longer
 * allowed, or the member changed meanwhile); the page then shows the current state.
 */
export async function runMemberAction(
  poolId: string,
  membershipId: string,
  action: string,
): Promise<boolean> {
  const viewer = await roleIn(poolId);
  const parsed = memberActions.safeParse(action);
  if (!viewer || !parsed.success || (await isPoolFinished(poolId))) return false;
  const { db } = database();
  const now = new Date();
  const input = { poolId, membershipId, now };
  // Read before the action: a deleted imported player has no name afterwards.
  const name = await findMemberName(db, poolId, membershipId);

  let done = false;
  if (parsed.data === 'remove') {
    done = await removeMember(db, { ...input, by: viewer.role === 'admin' ? 'admin' : 'co_admin' });
  } else if (parsed.data === 'delete') {
    // Imported rows are the admin's alone; everyone's rank can move once one goes.
    done = viewer.role === 'admin' && (await deletePlaceholder(db, { poolId, membershipId }));
    if (done) await rescorePool(db, poolId);
  } else if (parsed.data === 'remove-imports') {
    // The admin's alone, like importing: everyone's rank can move (#301).
    const removed =
      viewer.role === 'admin' ? await removeImportedPicks(db, { poolId, membershipId }) : null;
    if (removed) {
      await rescorePool(db, poolId);
      if (name) {
        await logActivity(poolId, viewer.user.id, {
          kind: 'imported_picks_removed',
          name,
          ...removed,
        });
      }
    }
    revalidatePath(membersPath(poolId));
    return removed !== null;
  } else if (viewer.role === 'admin') {
    done =
      parsed.data === 'make-admin'
        ? await handOverAdmin(db, {
            poolId,
            fromUserId: viewer.user.id,
            toMembershipId: membershipId,
            now,
          })
        : await setCoAdmin(db, { ...input, coAdmin: parsed.data === 'make-co-admin' });
  }
  if (done && name) {
    const action = parsed.data;
    await logActivity(
      poolId,
      viewer.user.id,
      action === 'remove'
        ? { kind: 'member_removed', name }
        : action === 'delete'
          ? { kind: 'placeholder_deleted', name }
          : action === 'make-admin'
            ? { kind: 'admin_handed_over', name }
            : { kind: 'co_admin_changed', name, coAdmin: action === 'make-co-admin' },
    );
  }
  revalidatePath(membersPath(poolId));
  return done;
}

/**
 * Merges an imported row into a player who joined (the admin only): their imported picks move
 * over and the table is worked out again.
 */
export async function mergePlaceholderAction(
  poolId: string,
  placeholderId: string,
  intoMembershipId: string,
): Promise<boolean> {
  const viewer = await roleIn(poolId);
  if (viewer?.role !== 'admin' || (await isPoolFinished(poolId))) return false;
  const { db } = database();
  const [from, into] = await Promise.all([
    findMemberName(db, poolId, placeholderId),
    findMemberName(db, poolId, intoMembershipId),
  ]);
  const moved = await mergePlaceholder(db, { poolId, placeholderId, intoMembershipId });
  if (moved !== null) {
    await rescorePool(db, poolId);
    if (from && into) {
      await logActivity(poolId, viewer.user.id, { kind: 'placeholder_merged', from, into });
    }
  }
  revalidatePath(membersPath(poolId));
  return moved !== null;
}

/** The answer to a form in a member's sheet: an error to show under the field, or done. */
export type FormState = { error: string } | { done: true } | null;

/** Renames an imported row (the admin only). Bound to the pool and row; reads `name`. */
export async function renamePlaceholderAction(
  poolId: string,
  membershipId: string,
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const viewer = await roleIn(poolId);
  if (viewer?.role !== 'admin') return { error: 'Only the admin can rename imported players.' };
  if (await isPoolFinished(poolId)) return { error: finishedMessage };
  const name = parseName(form.get('name'));
  if (!name.ok) return { error: name.error };
  const { db } = database();
  const before = await findMemberName(db, poolId, membershipId);
  const done = await renamePlaceholder(db, {
    poolId,
    membershipId,
    name: name.value,
    now: new Date(),
  });
  if (done && before && before !== name.value) {
    await logActivity(poolId, viewer.user.id, {
      kind: 'placeholder_renamed',
      from: before,
      to: name.value,
    });
  }
  revalidatePath(membersPath(poolId));
  return done ? { done: true } : { error: 'That player has changed in the meantime.' };
}

const lockedMessage =
  'Starting points can’t change any more: the first counted round has kicked off.';

/**
 * Sets a player's or placeholder's starting points (#443). Admins and co-admins both may, until
 * the first counted round locks. Bound to the pool and row; reads `points`.
 */
export async function setStartingPointsAction(
  poolId: string,
  membershipId: string,
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const viewer = await roleIn(poolId);
  if (!viewer) return { error: 'Only the admin and co-admins can set starting points.' };
  if (await isPoolFinished(poolId)) return { error: finishedMessage };
  const points = parseStartingPoints(form.get('points'));
  if (!points.ok) return { error: points.error };
  const { db } = database();
  const name = await findMemberName(db, poolId, membershipId);
  const result = await setStartingPoints(db, {
    poolId,
    membershipId,
    points: points.value,
    now: new Date(),
  });
  revalidatePath(membersPath(poolId));
  if (result === 'locked') return { error: lockedMessage };
  if (result === 'not-member') return { error: 'That player has changed in the meantime.' };
  if (name && result.from !== result.to) {
    await logActivity(poolId, viewer.user.id, { kind: 'starting_points_set', name, ...result });
  }
  return { done: true };
}

/**
 * Adds a player who isn't on the app yet, with a name and starting points (#443). The admin only,
 * like the rest of the placeholder actions, until the first counted round locks. Reads `name`
 * and `points`.
 */
export async function addPlaceholderAction(
  poolId: string,
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const viewer = await roleIn(poolId);
  if (viewer?.role !== 'admin') return { error: 'Only the admin can add players this way.' };
  if (await isPoolFinished(poolId)) return { error: finishedMessage };
  const name = parseName(form.get('name'));
  if (!name.ok) return { error: name.error };
  const points = parseStartingPoints(form.get('points'));
  if (!points.ok) return { error: points.error };
  const result = await addPlaceholder(database().db, {
    poolId,
    name: name.value,
    points: points.value,
    now: new Date(),
  });
  revalidatePath(membersPath(poolId));
  if (result === 'locked') return { error: lockedMessage };
  if (result === 'no-pool') return { error: 'This pool no longer exists.' };
  await logActivity(poolId, viewer.user.id, {
    kind: 'placeholder_added',
    name: name.value,
    points: points.value,
  });
  return { done: true };
}
