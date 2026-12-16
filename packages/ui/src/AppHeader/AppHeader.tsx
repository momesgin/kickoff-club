import { Avatar } from '../Avatar/Avatar.tsx';
import { Icon } from '../Icon/Icon.tsx';
import { Logo } from '../Logo/Logo.tsx';
import a11y from '../shared/a11y.module.css';
import { PlainLink } from '../shared/link.tsx';
import styles from './AppHeader.module.css';

import type { LinkComponent, NavItem } from '../shared/link.tsx';
import type { ReactNode } from 'react';

export interface AppHeaderUser {
  /** The signed-in player's display name, for the avatar's initials. */
  name: string;
  /** Where the avatar goes: the profile page. */
  href: string;
}

interface CommonProps {
  /** Shows the avatar as a link to the profile. Leave out when nobody is signed in. */
  user?: AppHeaderUser;
  /** Renders links. Pass `next/link` in the app; defaults to a plain `<a>`. */
  linkAs?: LinkComponent;
  /** Makes the logo a link home. Leave out where the logo goes nowhere. */
  homeHref?: string;
  /**
   * A dark band continues the header block under it, on phones only or on every width. The band
   * then ends the block with the lime edge (give it `headerBandClassName`), so the header doesn't.
   */
  bandBelow?: HeaderBandWidths;
  className?: string;
}

/** Where a dark band under the header shows: on phones only, or on every width. */
export type HeaderBandWidths = 'phone' | 'always';

export interface HomeHeaderProps extends CommonProps {
  /**
   * Logo and wordmark, with the main tabs on wide screens when given (the bottom nav takes over on
   * phones). Without tabs: the landing and sign-in pages, and a player with no league yet.
   */
  variant?: 'home';
  /** The main tabs, shown in the header on wide screens. */
  tabs?: readonly NavItem[];
  /** The current tab's id, or `profile` when the profile page is open (rings the avatar). */
  active?: string;
}

export interface BackHeaderProps extends CommonProps {
  /** A sub-page on a phone: a back link and the page title. */
  variant: 'back';
  /** The page title. It is the page's `<h1>`, so don't add another. */
  title: string;
  backHref: string;
  /** Read by screen readers for the back link, e.g. "Back to My picks". */
  backLabel?: string;
  /** `close` (an X) for a flow you leave rather than go back from, like Create a pool. */
  backIcon?: 'back' | 'close';
}

export type AppHeaderProps = HomeHeaderProps | BackHeaderProps;

/** At and above this width the header carries the tabs. Matches `BottomNav`. */
export const WIDE_FROM = '48rem';

export interface HeaderBandOptions {
  /**
   * Set to `false` to end the band with the rounded corners only, for a band whose own content
   * already ends it in lime, like the step progress on Create a pool (#402).
   */
  edge?: boolean;
}

/**
 * Ends a dark band under the header with the header's lime edge and rounded corners, so the
 * header and the band read as one block. Pass `phone` for a band that only shows as dark on
 * phones, and give the header the same `bandBelow`.
 */
export function headerBandClassName(
  widths: HeaderBandWidths = 'always',
  { edge = true }: HeaderBandOptions = {},
): string {
  return [styles.band, widths === 'phone' && styles.bandPhone, !edge && styles.bandNoEdge]
    .filter(Boolean)
    .join(' ');
}

/**
 * The dark bar at the top of every page (Penpot `nav / app-header`). One component covers the
 * Penpot phone, phone-home and desktop variants: the header changes layout with the screen width
 * in CSS, so the server renders the same HTML for every device.
 */
export function AppHeader(props: AppHeaderProps) {
  const Link = props.linkAs ?? PlainLink;
  const classes = [
    styles.header,
    props.bandBelow === 'always' && styles.bandBelow,
    props.bandBelow === 'phone' && styles.bandBelowPhone,
    props.className,
  ]
    .filter(Boolean)
    .join(' ');
  const profileActive = props.variant !== 'back' && props.active === 'profile';

  const avatar = props.user && (
    <Link
      href={props.user.href}
      className={[styles.profile, profileActive && styles.profileActive].filter(Boolean).join(' ')}
      aria-current={profileActive ? 'page' : undefined}
    >
      <Avatar name={props.user.name} you />
      <span className={a11y.visuallyHidden}>Your profile</span>
    </Link>
  );

  if (props.variant === 'back') {
    return (
      <header className={classes}>
        <Link href={props.backHref} className={styles.back} aria-label={props.backLabel ?? 'Back'}>
          <Icon name={props.backIcon === 'close' ? 'close' : 'chevron-left'} />
        </Link>
        <h1 className={styles.title} dir="auto">
          {props.title}
        </h1>
      </header>
    );
  }

  // The logo is a link home when there is a home to go to. Its name says where it goes and starts
  // with the wordmark's visible text, so voice control users can say what they see.
  const homeLink = (logo: ReactNode) =>
    props.homeHref === undefined ? (
      logo
    ) : (
      <Link href={props.homeHref} className={styles.home} aria-label="Kickoff Club, your leagues">
        {logo}
      </Link>
    );

  const tabs = props.tabs ?? [];

  return (
    <header className={[classes, tabs.length > 0 && styles.withTabs].filter(Boolean).join(' ')}>
      {homeLink(<Logo wordmark />)}
      {tabs.length > 0 && (
        <nav className={[styles.tabs, styles.wideOnly].join(' ')} aria-label="Main">
          <ul className={styles.tabList}>
            {tabs.map((tab) => (
              <li key={tab.id}>
                <Link
                  href={tab.href}
                  className={styles.tab}
                  aria-current={tab.id === props.active ? 'page' : undefined}
                >
                  <span className={styles.tabLabel} data-label={tab.label}>
                    {tab.label}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
      {avatar}
    </header>
  );
}
