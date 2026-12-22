import { AppHeader, Icon } from '@kickoff/ui';

import { AppLink } from '../../lib/nav.tsx';
import { MainHeader } from './MainHeader.tsx';
import styles from './sub-page-header.module.css';

import type { MainTab } from '../../lib/nav.tsx';
import type { Route } from 'next';

export interface SubPageHeaderProps {
  readonly user: { readonly name: string };
  /** The page's title: the back header's on phones, the page heading on wide screens. */
  readonly title: string;
  readonly backHref: Route;
  /** "Back to Members": read out on phones, and the back link's words on wide screens. */
  readonly backLabel: string;
  /** The main tab the page sits under, lit in the wide header. */
  readonly active: MainTab;
}

/**
 * The top of a page one level under another (#559), like Leave league or Invite players. Phones
 * get the back header. Wide screens keep the main header with its tabs, then a back link and the
 * page's title in the page's 40rem column, as under Manage and Profile.
 */
export function SubPageHeader({ user, title, backHref, backLabel, active }: SubPageHeaderProps) {
  return (
    <>
      <div className={styles.phoneOnly}>
        <AppHeader
          variant="back"
          title={title}
          backHref={backHref}
          backLabel={backLabel}
          linkAs={AppLink}
        />
      </div>
      <div className={styles.wideOnly}>
        <MainHeader user={user} active={active} />
        <div className={styles.top}>
          <AppLink href={backHref} className={styles.back}>
            <Icon name="chevron-left" />
            {backLabel}
          </AppLink>
          <h1 className={styles.title}>{title}</h1>
        </div>
      </div>
    </>
  );
}
