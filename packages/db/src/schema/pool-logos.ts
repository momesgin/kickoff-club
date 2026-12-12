import { sql } from 'drizzle-orm';
import { check, pgTable, text, uuid } from 'drizzle-orm/pg-core';

import { bytes, timestamps } from './columns.ts';
import { pools } from './pools.ts';
import { users } from './users.ts';

/** The largest pool logo we keep. The browser shrinks each upload to a small square first. */
export const MAX_POOL_LOGO_BYTES = 64 * 1024;

/**
 * A picture a pool's admin uploaded as the pool's logo, shown next to its name. A pool without
 * a row shows its competition's default (the trophy). Only the pool's players see it. Like team
 * logos (ADR 0013), the image is always a small PNG or WebP that the browser drew.
 */
export const poolLogos = pgTable(
  'pool_logos',
  {
    poolId: uuid('pool_id')
      .primaryKey()
      .references(() => pools.id, { onDelete: 'cascade' }),
    image: bytes('image').notNull(),
    /** `image/png` or `image/webp`. */
    contentType: text('content_type').notNull(),
    uploadedBy: uuid('uploaded_by').references(() => users.id, { onDelete: 'set null' }),
    ...timestamps,
  },
  (t) => [
    check('pool_logos_type', sql`${t.contentType} in ('image/png', 'image/webp')`),
    check(
      'pool_logos_size',
      sql`octet_length(${t.image}) between 1 and ${sql.raw(String(MAX_POOL_LOGO_BYTES))}`,
    ),
  ],
);
