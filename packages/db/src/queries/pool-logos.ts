import { eq, sql } from 'drizzle-orm';

import { poolLogos } from '../schema/pool-logos.ts';

import type { Database } from '../database.ts';

export { MAX_POOL_LOGO_BYTES } from '../schema/pool-logos.ts';

export type PoolLogoType = 'image/png' | 'image/webp';

/** A pool's uploaded logo, with its bytes, or null when it shows the competition's default. */
export const findPoolLogo = async (db: Database, poolId: string) => {
  const [row] = await db
    .select({
      image: poolLogos.image,
      contentType: poolLogos.contentType,
      updatedAt: poolLogos.updatedAt,
    })
    .from(poolLogos)
    .where(eq(poolLogos.poolId, poolId));
  if (!row) return null;
  return {
    image: new Uint8Array(row.image),
    contentType: row.contentType as PoolLogoType,
    version: String(row.updatedAt.getTime()),
  };
};

/** The version of a pool's uploaded logo (for its URL), or null when it has none. */
export const findPoolLogoVersion = async (db: Database, poolId: string): Promise<string | null> => {
  const [row] = await db
    .select({ updatedAt: poolLogos.updatedAt })
    .from(poolLogos)
    .where(eq(poolLogos.poolId, poolId));
  return row ? String(row.updatedAt.getTime()) : null;
};

/** Saves a pool's logo, replacing the one it had (the admin only; callers check). */
export const savePoolLogo = async (
  db: Database,
  {
    poolId,
    uploadedBy,
    image,
    contentType,
    now,
  }: {
    poolId: string;
    uploadedBy: string;
    image: Uint8Array;
    contentType: PoolLogoType;
    now: Date;
  },
): Promise<void> => {
  await db
    .insert(poolLogos)
    .values({ poolId, image, contentType, uploadedBy, createdAt: now, updatedAt: now })
    .onConflictDoUpdate({
      target: poolLogos.poolId,
      set: {
        image: sql`excluded.image`,
        contentType: sql`excluded.content_type`,
        uploadedBy: sql`excluded.uploaded_by`,
        updatedAt: now,
      },
    });
};

/** Takes a pool's logo off, so it shows its competition's default again. */
export const removePoolLogo = async (db: Database, poolId: string): Promise<void> => {
  await db.delete(poolLogos).where(eq(poolLogos.poolId, poolId));
};
