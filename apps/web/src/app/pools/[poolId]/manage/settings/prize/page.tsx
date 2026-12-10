import Link from 'next/link';

import { MAX_PRIZE_NOTE } from '../../../../../../lib/pools/settings.ts';
import styles from '../../manage.module.css';
import { ManageShell } from '../../ManageShell.tsx';
import { savePrizeNote } from '../actions.ts';
import { loadSettings } from '../admin.ts';
import { DetailForm } from '../DetailForm.tsx';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Prize note' };

export default async function PrizeNotePage({
  params,
}: PageProps<'/pools/[poolId]/manage/settings/prize'>) {
  const { poolId } = await params;
  const { user, loaded, settings } = await loadSettings(poolId);
  return (
    <ManageShell user={user} {...loaded} active="settings">
      <Link href={`/pools/${poolId}/manage/settings`} className={styles.textLink}>
        Back to Settings
      </Link>
      <DetailForm
        action={savePrizeNote.bind(null, poolId)}
        label="Prize note"
        name="prizeNote"
        current={settings.prizeNote ?? ''}
        maxLength={MAX_PRIZE_NOTE}
        hint="What the winner gets, for example “£20 each, winner takes the pot”. A note only: no money goes through Kickoff Club. Leave it empty to remove it."
      />
    </ManageShell>
  );
}
