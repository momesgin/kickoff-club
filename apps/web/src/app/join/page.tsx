import { AppHeader } from '@kickoff/ui';

import { requireUser } from '../../lib/auth/server.ts';
import { AppLink } from '../../lib/nav.tsx';
import styles from './join.module.css';
import { OpenInviteForm } from './OpenInviteForm.tsx';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Join a pool' };

/** Join a pool from a link or code someone sent (the top of Penpot `phone / join`). */
export default async function JoinWithCodePage() {
  await requireUser();
  return (
    <div className={styles.screen}>
      <AppHeader
        variant="back"
        title="Join a pool"
        backHref="/pools"
        backLabel="Back to Your pools"
        linkAs={AppLink}
      />
      <main className={styles.main}>
        <OpenInviteForm />
      </main>
    </div>
  );
}
