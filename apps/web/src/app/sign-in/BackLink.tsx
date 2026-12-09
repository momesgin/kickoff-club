import { Icon } from '@kickoff/ui';
import Link from 'next/link';

import styles from './auth.module.css';

import type { Route } from 'next';

/** The chevron at the top of the sign-in steps. */
export function BackLink({ href }: { readonly href: Route }) {
  return (
    <Link href={href} className={styles.back}>
      <Icon name="chevron-left" label="Back" />
    </Link>
  );
}
