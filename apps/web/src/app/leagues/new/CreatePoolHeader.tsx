import { AppHeader, headerBandClassName } from '@kickoff/ui';

import { AppLink } from '../../../lib/nav.tsx';
import styles from './create.module.css';

import type { MouseEvent, ReactNode } from 'react';

interface CreatePoolHeaderProps {
  /** The signed-in player's name, for the avatar on wide screens. */
  readonly userName: string;
  /**
   * Shown under the title, in the same dark block: the step progress. Its lime bar ends the block,
   * so the block leaves out the header's lime edge (#402).
   */
  readonly children?: ReactNode;
  /**
   * Set while the form has something entered: a click on a header link (the close, the logo, the
   * avatar) calls this with the link's address instead of leaving, so the form can ask first.
   */
  readonly onLeave?: ((href: string) => void) | undefined;
}

/**
 * The top of Create a pool. Phones get the back header from the Penpot design, with a close (X)
 * because it leaves the flow: the Back button at the bottom is the one for the previous step.
 * Wide screens get the same header as Your pools and Profile (logo and avatar), with the page
 * title under it, so the page doesn't lose the app's navigation (#162).
 */
export function CreatePoolHeader({ userName, children, onLeave }: CreatePoolHeaderProps) {
  const ask = (event: MouseEvent<HTMLDivElement>) => {
    if (!onLeave || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!(event.target instanceof Element)) return;
    const link = event.target.closest('a[href]');
    const href = link?.getAttribute('href');
    if (!href) return;
    // Stopped while capturing, so the link's own handler never starts the navigation.
    event.preventDefault();
    event.stopPropagation();
    onLeave(href);
  };

  return (
    <div
      className={[styles.top, headerBandClassName('always', { edge: false })].join(' ')}
      onClickCapture={ask}
    >
      <div className={styles.phoneOnly}>
        <AppHeader
          variant="back"
          title="Create a league"
          backHref="/leagues"
          backLabel="Close, back to Your leagues"
          backIcon="close"
          bandBelow="always"
          linkAs={AppLink}
        />
      </div>
      <div className={styles.wideOnly}>
        <AppHeader
          variant="home"
          user={{ name: userName, href: '/profile' }}
          bandBelow="always"
          homeHref="/leagues"
          linkAs={AppLink}
        />
        <h1 className={styles.pageTitle}>Create a league</h1>
      </div>
      {children}
    </div>
  );
}
