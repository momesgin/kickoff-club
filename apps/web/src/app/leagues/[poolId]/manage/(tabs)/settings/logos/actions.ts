'use server';

import {
  deleteTeamLogos,
  listPlayerPools,
  listPoolTeams,
  removePoolTeamLogos,
  savePoolTeamLogos,
  upsertTeamLogos,
} from '@kickoff/db';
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
  return pool?.role === 'admin' ? { user, kind: pool.poolKind } : null;
};

/** The admin of this competition league (EPL), or null: only they change teams' own logos. */
const competitionAdminOf = async (poolId: string) => {
  const admin = await adminOf(poolId);
  return admin?.kind === 'competition' ? admin.user : null;
};

/** Logos show on the picks and results screens, so those pages draw again. */
const refresh = (poolId: string) => {
  revalidatePath(`/leagues/${poolId}`, 'layout');
};

/** Teams' own logos show on every league's screens, so every page draws again. */
const refreshAll = () => {
  revalidatePath('/', 'layout');
};

const ONLY_ADMIN = 'Only the admin can change the team images.';

/** Reads one `logo:<teamId>` file per team, each a small PNG or WebP the browser drew. */
const readLogos = async (form: FormData): Promise<TeamLogoUpload[] | { error: string }> => {
  const logos: TeamLogoUpload[] = [];
  for (const [key, value] of form.entries()) {
    if (!key.startsWith('logo:') || typeof value === 'string') continue;
    if (logos.length >= MAX_LOGO_FILES) return { error: 'That’s too many images at once.' };
    const image = new Uint8Array(await value.arrayBuffer());
    const contentType = checkLogoBytes(image);
    if (!contentType) return { error: 'One of the images couldn’t be used. Try another file.' };
    logos.push({ teamId: key.slice('logo:'.length), image, contentType });
  }
  return logos;
};

/** Saves team logos (#211). Bound to the pool. The page sends a few at a time. */
export async function saveTeamLogos(poolId: string, form: FormData): Promise<LogoResult> {
  const admin = (await adminOf(poolId))?.user;
  if (!admin) return { error: ONLY_ADMIN };
  if (await isPoolFinished(poolId)) return { error: finishedMessage };

  const logos = await readLogos(form);
  if ('error' in logos) return logos;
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
  if (!(await adminOf(poolId))) return { status: 'error', message: ONLY_ADMIN };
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
  const admin = (await adminOf(poolId))?.user;
  if (!admin || (await isPoolFinished(poolId))) return;
  const removed = await removePoolTeamLogos(database().db, poolId, [teamId]);
  if (removed > 0) await logActivity(poolId, admin.id, { kind: 'team_logos_changed' });
  refresh(poolId);
}

/** Takes every logo off the pool. Bound to the pool. */
export async function removeAllTeamLogos(poolId: string): Promise<void> {
  const admin = (await adminOf(poolId))?.user;
  if (!admin || (await isPoolFinished(poolId))) return;
  const removed = await removePoolTeamLogos(database().db, poolId);
  if (removed > 0) await logActivity(poolId, admin.id, { kind: 'team_logos_changed' });
  refresh(poolId);
}

/**
 * Saves teams' own logos from a competition league (#511), so they show in every league and stay
 * for next season. Bound to the league; only its admin, and only for teams in its season.
 */
export async function saveOwnTeamLogos(poolId: string, form: FormData): Promise<LogoResult> {
  const admin = await competitionAdminOf(poolId);
  if (!admin) return { error: ONLY_ADMIN };
  if (await isPoolFinished(poolId)) return { error: finishedMessage };

  const logos = await readLogos(form);
  if ('error' in logos) return logos;
  if (logos.length === 0) return { saved: 0 };

  const saved = await upsertTeamLogos(database().db, {
    poolId,
    uploadedBy: admin.id,
    logos,
    now: new Date(),
  });
  if (saved > 0) await logActivity(poolId, admin.id, { kind: 'team_logos_changed' });
  refreshAll();
  return { saved };
}

/** Takes one team's own logo off, from a competition league. Bound to the league and team. */
export async function removeOwnTeamLogo(poolId: string, teamId: string): Promise<void> {
  const admin = await competitionAdminOf(poolId);
  if (!admin || (await isPoolFinished(poolId))) return;
  const { db } = database();
  const playing = (await listPoolTeams(db, poolId)).some((team) => team.id === teamId);
  if (!playing) return;
  const removed = await deleteTeamLogos(db, [teamId]);
  if (removed > 0) await logActivity(poolId, admin.id, { kind: 'team_logos_changed' });
  refreshAll();
}

/** Takes the own logos off every team in a competition league's season. Bound to the league. */
export async function removeAllOwnTeamLogos(poolId: string): Promise<void> {
  const admin = await competitionAdminOf(poolId);
  if (!admin || (await isPoolFinished(poolId))) return;
  const { db } = database();
  const teams = await listPoolTeams(db, poolId);
  const removed = await deleteTeamLogos(
    db,
    teams.map((team) => team.id),
  );
  if (removed > 0) await logActivity(poolId, admin.id, { kind: 'team_logos_changed' });
  refreshAll();
}
