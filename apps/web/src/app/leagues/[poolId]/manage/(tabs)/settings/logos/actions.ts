'use server';

import { listPlayerPools, removePoolTeamLogos, savePoolTeamLogos } from '@kickoff/db';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { getCurrentUser } from '../../../../../../../lib/auth/server.ts';
import { database } from '../../../../../../../lib/db.ts';
import { importCaps, logoSheetReader } from '../../../../../../../lib/import/server.ts';
import { finishedMessage, isPoolFinished } from '../../../../../../../lib/pools/finished.ts';
import { logActivity } from '../../../../../../../lib/pools/log-activity.ts';
import { MAX_LOGO_FILES } from '../../../../../../../lib/pools/logo-limits.ts';
import { findLogos } from '../../../../../../../lib/pools/logo-sheet.ts';
import { checkLogoBytes } from '../../../../../../../lib/pools/team-logos.ts';

import type { FindLogosOutcome } from '../../../../../../../lib/pools/logo-sheet.ts';
import type { TeamLogoUpload } from '@kickoff/db';

export type LogoResult = { readonly saved: number } | { readonly error: string };

/** The admin of this pool, or null. A server action is public, so each one checks again. */
const adminOf = async (poolId: string) => {
  const user = await getCurrentUser();
  if (!user) redirect('/sign-in');
  const pool = (await listPlayerPools(database().db, user.id)).find((p) => p.poolId === poolId);
  return pool?.role === 'admin' ? user : null;
};

/** Logos show on the picks and results screens, so those pages draw again. */
const refresh = (poolId: string) => {
  revalidatePath(`/leagues/${poolId}`, 'layout');
};

/**
 * Saves team logos (#211). Bound to the pool; reads one `logo:<teamId>` file per team, each a
 * small PNG or WebP the browser drew. The page sends a few at a time.
 */
export async function saveTeamLogos(poolId: string, form: FormData): Promise<LogoResult> {
  const admin = await adminOf(poolId);
  if (!admin) return { error: 'Only the admin can change the team images.' };
  if (await isPoolFinished(poolId)) return { error: finishedMessage };

  const logos: TeamLogoUpload[] = [];
  for (const [key, value] of form.entries()) {
    if (!key.startsWith('logo:') || typeof value === 'string') continue;
    if (logos.length >= MAX_LOGO_FILES) return { error: 'That’s too many images at once.' };
    const image = new Uint8Array(await value.arrayBuffer());
    const contentType = checkLogoBytes(image);
    if (!contentType) return { error: 'One of the images couldn’t be used. Try another file.' };
    logos.push({ teamId: key.slice('logo:'.length), image, contentType });
  }
  if (logos.length === 0) return { saved: 0 };

  const saved = await savePoolTeamLogos(database().db, {
    poolId,
    uploadedBy: admin.id,
    logos,
    now: new Date(),
  });
  if (saved > 0) await logActivity(poolId, admin.id, { kind: 'team_logos_changed' });
  refresh(poolId);
  return { saved };
}

/**
 * Finds the team logos in one image of them all (#212). Bound to the pool; reads the `image` the
 * browser made small. Says where each logo is; the browser cuts them out of its own copy, and the
 * admin checks them on the usual screen before anything is saved.
 */
export async function findTeamLogos(poolId: string, form: FormData): Promise<FindLogosOutcome> {
  if (!(await adminOf(poolId))) {
    return { status: 'error', message: 'Only the admin can change the team images.' };
  }
  if (await isPoolFinished(poolId)) return { status: 'error', message: finishedMessage };
  const reader = logoSheetReader();
  if (!reader) return { status: 'error', message: 'Reading images isn’t turned on here.' };
  const image = form.get('image');
  if (!image || typeof image === 'string') {
    return { status: 'error', message: 'Pick an image first.' };
  }
  return findLogos(
    { db: database().db, reader, caps: importCaps(), now: new Date() },
    { poolId, data: new Uint8Array(await image.arrayBuffer()) },
  );
}

/** Takes one team's logo off, so it shows its shirt again. Bound to the pool and team. */
export async function removeTeamLogo(poolId: string, teamId: string): Promise<void> {
  const admin = await adminOf(poolId);
  if (!admin || (await isPoolFinished(poolId))) return;
  const removed = await removePoolTeamLogos(database().db, poolId, [teamId]);
  if (removed > 0) await logActivity(poolId, admin.id, { kind: 'team_logos_changed' });
  refresh(poolId);
}

/** Takes every logo off the pool. Bound to the pool. */
export async function removeAllTeamLogos(poolId: string): Promise<void> {
  const admin = await adminOf(poolId);
  if (!admin || (await isPoolFinished(poolId))) return;
  const removed = await removePoolTeamLogos(database().db, poolId);
  if (removed > 0) await logActivity(poolId, admin.id, { kind: 'team_logos_changed' });
  refresh(poolId);
}
