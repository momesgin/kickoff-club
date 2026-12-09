import { sql } from 'drizzle-orm';
import { check, pgTable, text } from 'drizzle-orm/pg-core';

import { id, timestamps } from './columns.ts';

const hexColour = (column: string) => sql`${sql.raw(column)} ~ '^#[0-9A-F]{6}$'`;

/**
 * A side that plays matches. Kit colours are our own data (the fixtures API only gives colour
 * names): the away team switches to its backup colour when the two main colours clash.
 */
export const teams = pgTable(
  'teams',
  {
    id: id(),
    name: text('name').notNull(),
    /** Short name from the fixtures API, e.g. `Man United`. */
    shortName: text('short_name').notNull(),
    /** Three-letter code, e.g. `MUN`. */
    code: text('code').notNull(),
    /** Upper-case `#RRGGBB`. */
    mainColour: text('main_colour').notNull(),
    backupColour: text('backup_colour').notNull(),
    externalId: text('external_id').unique(),
    ...timestamps,
  },
  () => [
    check('teams_main_colour_hex', hexColour('main_colour')),
    check('teams_backup_colour_hex', hexColour('backup_colour')),
  ],
);
