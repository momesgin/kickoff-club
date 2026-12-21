import { sql } from 'drizzle-orm';
import { check, pgTable, primaryKey, text, uuid } from 'drizzle-orm/pg-core';

import { bytes, timestamps } from './columns.ts';
import { pools } from './pools.ts';
import { teams } from './teams.ts';
import { users } from './users.ts';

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

/**
 * A team's own logo (#511), saved on the team, not on a league, so it stays from one season to
 * the next. A competition league's admin (EPL) uploads it, and every match card shows it in place
 * of the shirt, unless the league has its own logo for that team. Same rules as a league's logo:
 * a small PNG or WebP the browser drew, never an SVG.
 */
export const teamLogos = pgTable(
  'team_logos',
  {
    teamId: uuid('team_id')
      .primaryKey()
      .references(() => teams.id, { onDelete: 'cascade' }),
    image: bytes('image').notNull(),
    /** `image/png` or `image/webp`. */
    contentType: text('content_type').notNull(),
    uploadedBy: uuid('uploaded_by').references(() => users.id, { onDelete: 'set null' }),
    ...timestamps,
  },
  (t) => [
    check('team_logos_type', sql`${t.contentType} in ('image/png', 'image/webp')`),
    check(
      'team_logos_size',
      sql`octet_length(${t.image}) between 1 and ${sql.raw(String(MAX_TEAM_LOGO_BYTES))}`,
    ),
  ],
);
