import { listOpenSeasons, listStartRounds } from '@kickoff/db';
import { EmptyState } from '@kickoff/ui';

import { requireUser } from '../../../lib/auth/server.ts';
import { database } from '../../../lib/db.ts';
import { startChoices } from '../../../lib/pools/start.ts';
import styles from './create.module.css';
import { CreatePoolForm } from './CreatePoolForm.tsx';
import { CreatePoolHeader } from './CreatePoolHeader.tsx';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Create a league' };

/** Create a pool (Penpot `phone / create-1` to `create-3`): anyone signed in can start one. */
export default async function CreatePoolPage() {
  const user = await requireUser();
  const { db } = database();
  const now = new Date();
  const seasons = await listOpenSeasons(db, now.toISOString().slice(0, 10));

  if (seasons.length === 0) {
    return (
      <div className={styles.screen}>
        <CreatePoolHeader userName={user.name} />
        <main className={styles.main}>
          <EmptyState
            icon="clock"
            heading="No season to pick yet"
            body="Leagues open once the next season’s fixtures are out. Check back closer to the start."
          />
        </main>
      </div>
    );
  }

  const choices = await Promise.all(
    seasons.map(async (season) => ({
      seasonId: season.seasonId,
      competitionName: season.competitionName,
      competitionSlug: season.competitionSlug,
      roundLabel: season.roundLabel,
      detail: `${season.seasonName} · ${String(season.teamCount)} teams · ${String(season.matchCount)} matches`,
      start: startChoices(await listStartRounds(db, season.seasonId, now), user.timeZone),
    })),
  );

  return <CreatePoolForm userName={user.name} seasons={choices} />;
}
