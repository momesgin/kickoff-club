import { AppHeader } from '@kickoff/ui';

import { AppLink } from '../../../lib/nav.tsx';
import styles from './create.module.css';

import type { ReactNode } from 'react';

interface CreatePoolHeaderProps {
  /** The signed-in player's name, for the avatar on wide screens. */
  readonly userName: string;
  /** Shown under the title, in the same dark block: the step progress. */
  readonly children?: ReactNode;
}

/**
 * The top of Create a pool. Phones get the back header from the Penpot design. Wide screens get
 * the same header as Your pools and Profile (logo and avatar), with the page title under it, so
 * the page doesn't lose the app's navigation (#162).
 */
export function CreatePoolHeader({ userName, children }: CreatePoolHeaderProps) {
  return (
    <div className={styles.top}>
      <div className={styles.phoneOnly}>
        <AppHeader
          variant="back"
          title="Create a pool"
          backHref="/pools"
          backLabel="Back to Your pools"
          linkAs={AppLink}
        />
      </div>
      <div className={styles.wideOnly}>
        <AppHeader
          variant="home"
          user={{ name: userName, href: '/profile' }}
          homeHref="/pools"
          linkAs={AppLink}
        />
        <h1 className={styles.pageTitle}>Create a pool</h1>
      </div>
      {children}
    </div>
  );
}
