import { listOpenSeasons } from '@kickoff/db';
import { AppHeader, EmptyState } from '@kickoff/ui';

import { requireUser } from '../../../lib/auth/server.ts';
import { database } from '../../../lib/db.ts';
import { AppLink } from '../../../lib/nav.tsx';
import styles from './create.module.css';
import { CreatePoolForm } from './CreatePoolForm.tsx';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Create a pool' };

/** Create a pool (Penpot `phone / create-1` to `create-3`): anyone signed in can start one. */
export default async function CreatePoolPage() {
  await requireUser();
  const today = new Date().toISOString().slice(0, 10);
  const seasons = await listOpenSeasons(database().db, today);

  if (seasons.length === 0) {
    return (
      <div className={styles.screen}>
        <AppHeader
          variant="back"
          title="Create a pool"
          backHref="/pools"
          backLabel="Back to Your pools"
          linkAs={AppLink}
        />
        <main className={styles.main}>
          <EmptyState
            icon="clock"
            heading="No season to pick yet"
            body="Pools open once the next season’s fixtures are out. Check back closer to the start."
          />
        </main>
      </div>
    );
  }

  return (
    <CreatePoolForm
      seasons={seasons.map((season) => ({
        seasonId: season.seasonId,
        competitionName: season.competitionName,
        roundLabel: season.roundLabel,
        detail: `${season.seasonName} · ${String(season.teamCount)} teams · ${String(season.matchCount)} matches`,
      }))}
    />
  );
}
