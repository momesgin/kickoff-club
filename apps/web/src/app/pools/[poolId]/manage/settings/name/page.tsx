import Link from 'next/link';

import { MAX_POOL_NAME } from '../../../../../../lib/pools/settings.ts';
import styles from '../../manage.module.css';
import { ManageShell } from '../../ManageShell.tsx';
import { savePoolName } from '../actions.ts';
import { loadSettings } from '../admin.ts';
import { DetailForm } from '../DetailForm.tsx';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Pool name' };

export default async function PoolNamePage({
  params,
}: PageProps<'/pools/[poolId]/manage/settings/name'>) {
  const { poolId } = await params;
  const { user, loaded, settings } = await loadSettings(poolId);
  return (
    <ManageShell user={user} {...loaded} active="settings">
      <Link href={`/pools/${poolId}/manage/settings`} className={styles.textLink}>
        Back to Settings
      </Link>
      <DetailForm
        action={savePoolName.bind(null, poolId)}
        label="Pool name"
        name="name"
        current={settings.name}
        maxLength={MAX_POOL_NAME}
        hint={`Shown to every player. Up to ${String(MAX_POOL_NAME)} characters.`}
        required
      />
    </ManageShell>
  );
}
