import { sql } from 'drizzle-orm';
import {
  bigint,
  check,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';

import { id } from './columns.ts';
import { pools } from './pools.ts';
import { users } from './users.ts';

/**
 * Screenshots an admin had read for a history import (#46): what the reader saw, never the image.
 * One row per distinct image per pool (the fingerprint is a hash of its bytes), so uploading the
 * same screenshot twice costs nothing. They stay drafts until the admin saves the import.
 */
export const importReadings = pgTable(
  'import_readings',
  {
    id: id(),
    poolId: uuid('pool_id')
      .notNull()
      .references(() => pools.id, { onDelete: 'cascade' }),
    uploadedBy: uuid('uploaded_by').references(() => users.id, { onDelete: 'set null' }),
    /** SHA-256 of the image bytes, hex. */
    fingerprint: text('fingerprint').notNull(),
    /** The reading as `@kickoff/import` returns it (`Screenshot`); checked again when loaded. */
    reading: jsonb('reading').notNull(),
    model: text('model').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique('import_readings_pool_fingerprint').on(t.poolId, t.fingerprint)],
);

/**
 * Every paid call to an AI model, in millionths of a cent. A row is written before the call with
 * the most it could cost, then lowered to what it did cost, so the monthly caps hold even when
 * calls overlap. Kept apart from the readings: deleting a draft doesn't give its spend back.
 */
export const aiSpend = pgTable(
  'ai_spend',
  {
    id: id(),
    poolId: uuid('pool_id').references(() => pools.id, { onDelete: 'set null' }),
    purpose: text('purpose').notNull(),
    cost: bigint('cost', { mode: 'number' }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    check('ai_spend_cost_not_negative', sql`${t.cost} >= 0`),
    index('ai_spend_created_at').on(t.createdAt),
  ],
);
