'use server';

import { listPlayerPools, removePoolTeamLogos, savePoolTeamLogos } from '@kickoff/db';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { getCurrentUser } from '../../../../../../lib/auth/server.ts';
import { database } from '../../../../../../lib/db.ts';
import { MAX_LOGO_FILES } from '../../../../../../lib/pools/logo-limits.ts';
import { checkLogoBytes } from '../../../../../../lib/pools/team-logos.ts';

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
  revalidatePath(`/pools/${poolId}`, 'layout');
};

/**
 * Saves team logos (#211). Bound to the pool; reads `agree` and one `logo:<teamId>` file per
 * team, each a small PNG or WebP the browser drew. The page sends a few at a time.
 */
export async function saveTeamLogos(poolId: string, form: FormData): Promise<LogoResult> {
  const admin = await adminOf(poolId);
  if (!admin) return { error: 'Only the admin can change the team logos.' };
  if (form.get('agree') !== 'yes') {
    return { error: 'Tick the box to say you’re allowed to use these logos.' };
  }

  const logos: TeamLogoUpload[] = [];
  for (const [key, value] of form.entries()) {
    if (!key.startsWith('logo:') || typeof value === 'string') continue;
    if (logos.length >= MAX_LOGO_FILES) return { error: 'That’s too many logos at once.' };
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
  refresh(poolId);
  return { saved };
}

/** Takes one team's logo off, so it shows its shirt again. Bound to the pool and team. */
export async function removeTeamLogo(poolId: string, teamId: string): Promise<void> {
  if (!(await adminOf(poolId))) return;
  await removePoolTeamLogos(database().db, poolId, [teamId]);
  refresh(poolId);
}

/** Takes every logo off the pool. Bound to the pool. */
export async function removeAllTeamLogos(poolId: string): Promise<void> {
  if (!(await adminOf(poolId))) return;
  await removePoolTeamLogos(database().db, poolId);
  refresh(poolId);
}
