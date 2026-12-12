import { sql } from 'drizzle-orm';
import { check, customType, pgTable, primaryKey, text, uuid } from 'drizzle-orm/pg-core';

import { timestamps } from './columns.ts';
import { pools } from './pools.ts';
import { teams } from './teams.ts';
import { users } from './users.ts';

/** Raw bytes (`bytea`). Postgres drivers hand them over as a Node `Buffer`, a `Uint8Array`. */
const bytes = customType<{ data: Uint8Array; driverData: Uint8Array }>({
  dataType: () => 'bytea',
});

/** The largest logo we keep. The browser shrinks each upload to a small square first. */
export const MAX_TEAM_LOGO_BYTES = 64 * 1024;

/**
 * A logo a pool's admin uploaded for a team (#211), shown in that pool in place of the shirt.
 * Only the pool's players see it. The image is always a small PNG or WebP that the browser
 * drew; an SVG is never stored. The admin confirmed they may use it when uploading.
 */
export const poolTeamLogos = pgTable(
  'pool_team_logos',
  {
    poolId: uuid('pool_id')
      .notNull()
      .references(() => pools.id, { onDelete: 'cascade' }),
    teamId: uuid('team_id')
      .notNull()
      .references(() => teams.id, { onDelete: 'cascade' }),
    image: bytes('image').notNull(),
    /** `image/png` or `image/webp`. */
    contentType: text('content_type').notNull(),
    uploadedBy: uuid('uploaded_by').references(() => users.id, { onDelete: 'set null' }),
    ...timestamps,
  },
  (t) => [
    primaryKey({ columns: [t.poolId, t.teamId] }),
    check('pool_team_logos_type', sql`${t.contentType} in ('image/png', 'image/webp')`),
    check(
      'pool_team_logos_size',
      sql`octet_length(${t.image}) between 1 and ${sql.raw(String(MAX_TEAM_LOGO_BYTES))}`,
    ),
  ],
);
