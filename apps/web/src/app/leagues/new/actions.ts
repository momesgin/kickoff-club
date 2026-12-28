'use server';

import { savePoolLogo } from '@kickoff/db';
import { redirect } from 'next/navigation';

import { getCurrentUser } from '../../../lib/auth/server.ts';
import { database } from '../../../lib/db.ts';
import { createPoolFor } from '../../../lib/pools/create.ts';
import { checkLogoBytes } from '../../../lib/pools/team-logos.ts';

export type CreatePoolState =
  | { readonly status: 'invalid'; readonly reason: string }
  | { readonly status: 'season-closed' }
  | { readonly status: 'round-locked' }
  | { readonly status: 'rate-limited' }
  | { readonly status: 'signed-out' };

/**
 * Creates a pool from the form, then opens its Invite players page: a new pool's first job is
 * getting people in. Only failures come back to the form. `logo` holds the picture the admin
 * picked, if any, as `logo`: a small PNG or WebP the browser drew. Without it the pool shows its
 * competition's trophy.
 */
export async function createPoolAction(input: unknown, logo?: FormData): Promise<CreatePoolState> {
  const user = await getCurrentUser();
  if (!user) return { status: 'signed-out' };

  // Check the picture first, so a bad file never leaves a pool half made.
  const file = logo?.get('logo');
  let picture: { image: Uint8Array; contentType: 'image/png' | 'image/webp' } | undefined;
  if (file && typeof file !== 'string') {
    const image = new Uint8Array(await file.arrayBuffer());
    const contentType = checkLogoBytes(image);
    if (!contentType) {
      return { status: 'invalid', reason: 'The league image couldn’t be used. Try another one.' };
    }
    picture = { image, contentType };
  }

  const { db } = database();
  const now = new Date();
  const result = await createPoolFor(db, user.id, input, now);
  if (result.status !== 'created') return result;
  if (picture) {
    await savePoolLogo(db, { poolId: result.poolId, uploadedBy: user.id, ...picture, now });
  }
  redirect(`/leagues/${result.poolId}/invite?created`);
}
