import manage from '../manage.module.css';
import { ManageShell } from '../ManageShell.tsx';
import { deletePoolAction } from './actions.ts';
import { loadDelete } from './admin.ts';
import { DeleteForm } from './DeleteForm.tsx';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Delete league' };

/** Delete pool (#404): one level under Settings, for the admin only. */
export default async function DeletePoolPage({
  params,
}: PageProps<'/leagues/[poolId]/manage/delete'>) {
  const { poolId } = await params;
  const { user, loaded, playerCount } = await loadDelete(poolId);

  return (
    <ManageShell
      user={user}
      {...loaded}
      back={{ title: 'Delete league', href: `/leagues/${poolId}/manage/settings`, to: 'Settings' }}
    >
      <section className={manage.section}>
        <DeleteForm
          poolName={loaded.pool.poolName}
          playerCount={playerCount}
          poolId={poolId}
          action={deletePoolAction.bind(null, poolId)}
        />
      </section>
    </ManageShell>
  );
}
