import { ProfileShell } from '../ProfileShell.tsx';
import { loadSubpage } from '../subpage.ts';
import { NameForm } from './NameForm.tsx';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Display name' };

export default async function NamePage() {
  const { user, switcher } = await loadSubpage();
  return (
    <ProfileShell
      user={user}
      switcher={switcher}
      title="Display name"
      backHref="/profile"
      backLabel="Back to Profile"
    >
      <NameForm current={user.name} />
    </ProfileShell>
  );
}
