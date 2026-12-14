import { and, asc, eq, isNull, lt, or } from 'drizzle-orm';

import { appActivity } from '../schema/app-activity.ts';
import {
  oauthAccessTokens,
  oauthClients,
  oauthConsents,
  oauthRefreshTokens,
} from '../schema/oauth.ts';

import type { Database } from '../database.ts';

export interface ConnectedApp {
  readonly clientId: string;
  /** The name the app registered with, or "An app" when it gave none. */
  readonly name: string;
  readonly connectedAt: Date | null;
  readonly lastUsedAt: Date | null;
}

/** How often the last-used time is written: once a minute is exact enough to show. */
const TOUCH_EVERY_MS = 60_000;

/** The AI apps a person said yes to (#48), the first they connected first. */
export const listConnectedApps = async (db: Database, userId: string): Promise<ConnectedApp[]> => {
  const rows = await db
    .select({
      clientId: oauthConsents.clientId,
      name: oauthClients.name,
      connectedAt: oauthConsents.createdAt,
      lastUsedAt: oauthConsents.lastUsedAt,
    })
    .from(oauthConsents)
    .innerJoin(oauthClients, eq(oauthClients.clientId, oauthConsents.clientId))
    .where(eq(oauthConsents.userId, userId))
    .orderBy(asc(oauthConsents.createdAt), asc(oauthConsents.id));
  return rows.map((row) => {
    const name = row.name?.trim() ?? '';
    return { ...row, name: name === '' ? 'An app' : name };
  });
};

/**
 * Whether the person still has the app connected, noting that it was used just now. Access tokens
 * are checked by their signature alone, so this is what makes Disconnect work at once.
 */
export const checkAppConnection = async (
  db: Database,
  input: { readonly userId: string; readonly clientId: string; readonly now: Date },
): Promise<boolean> => {
  const mine = and(
    eq(oauthConsents.userId, input.userId),
    eq(oauthConsents.clientId, input.clientId),
  );
  const [consent] = await db
    .select({ id: oauthConsents.id })
    .from(oauthConsents)
    .innerJoin(oauthClients, eq(oauthClients.clientId, oauthConsents.clientId))
    .where(and(mine, or(isNull(oauthClients.disabled), eq(oauthClients.disabled, false))))
    .limit(1);
  if (!consent) return false;
  await db
    .update(oauthConsents)
    .set({ lastUsedAt: input.now })
    .where(
      and(
        mine,
        or(
          isNull(oauthConsents.lastUsedAt),
          lt(oauthConsents.lastUsedAt, new Date(input.now.getTime() - TOUCH_EVERY_MS)),
        ),
      ),
    );
  return true;
};

/**
 * Disconnects an app from a person's account (#48): removes their yes and every token the app
 * holds for them, so it has to ask again. The connect and the disconnect stay in the app's
 * activity. Returns whether there was anything to remove.
 */
export const disconnectApp = (
  db: Database,
  input: { readonly userId: string; readonly clientId: string; readonly now: Date },
): Promise<boolean> =>
  db.transaction(async (tx) => {
    const removed = await tx
      .delete(oauthConsents)
      .where(
        and(eq(oauthConsents.userId, input.userId), eq(oauthConsents.clientId, input.clientId)),
      )
      .returning({ connectedAt: oauthConsents.createdAt });
    const [consent] = removed;
    if (consent) {
      const line = { userId: input.userId, clientId: input.clientId };
      await tx
        .insert(appActivity)
        .values([
          ...(consent.connectedAt
            ? [{ ...line, action: 'connected', at: consent.connectedAt }]
            : []),
          { ...line, action: 'disconnected', at: input.now },
        ]);
    }
    // Access tokens first: they point at the refresh token they came from.
    await tx
      .delete(oauthAccessTokens)
      .where(
        and(
          eq(oauthAccessTokens.userId, input.userId),
          eq(oauthAccessTokens.clientId, input.clientId),
        ),
      );
    await tx
      .delete(oauthRefreshTokens)
      .where(
        and(
          eq(oauthRefreshTokens.userId, input.userId),
          eq(oauthRefreshTokens.clientId, input.clientId),
        ),
      );
    return removed.length > 0;
  });
