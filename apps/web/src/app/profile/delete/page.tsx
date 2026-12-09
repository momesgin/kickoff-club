import { ProfileShell } from '../ProfileShell.tsx';
import { loadSubpage } from '../subpage.ts';
import { DeleteForm } from './DeleteForm.tsx';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Delete my account' };

export default async function DeletePage() {
  const { user, poolName } = await loadSubpage();
  return (
    <ProfileShell
      user={user}
      poolName={poolName}
      title="Delete my account"
      backHref="/profile"
      backLabel="Back to Profile"
    >
      <DeleteForm email={user.email} />
    </ProfileShell>
  );
}
