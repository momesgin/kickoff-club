import { AppHeader } from '@kickoff/ui';

import { AppLink, mainTabs } from '../../lib/nav.tsx';

import type { MainTab } from '../../lib/nav.tsx';

export interface MainHeaderProps {
  readonly user: { readonly name: string };
  /** The current tab, or `profile` on the profile pages. */
  readonly active: MainTab | 'profile';
  /** A dark band follows on phones, so it draws the rounded end there. */
  readonly bandBelow?: 'phone';
}

/**
 * The header of the signed-in pages: the logo, the main tabs on wide screens (My picks, Results,
 * Leagues) and the avatar. There is no league to choose here: one pick counts in every league, and
 * a league's own pages sit under Leagues (#446).
 */
export function MainHeader({ user, active, bandBelow }: MainHeaderProps) {
  return (
    <AppHeader
      user={{ name: user.name, href: '/profile' }}
      tabs={mainTabs}
      active={active}
      bandBelow={bandBelow}
      homeHref="/leagues"
      linkAs={AppLink}
    />
  );
}
