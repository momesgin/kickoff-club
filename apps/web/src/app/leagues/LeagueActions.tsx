'use client';

import { headerBandClassName, Icon } from '@kickoff/ui';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';

import { JoinRow } from './JoinWithCode.tsx';
import { LeagueSearchForm } from './LeagueSearch.tsx';
import styles from './pools.module.css';

import type { LeagueFilter } from './LeagueSearch.tsx';
import type { ReactNode } from 'react';

interface LeagueActionsProps {
  /** Join is open from the start, as when a broken invite or an old /join link sends the player here. */
  readonly joinOpen: boolean;
  /** The page shows a search or a filter, so Find is open. */
  readonly searching: boolean;
  readonly query: string;
  readonly show: LeagueFilter;
  /** The title, and what wide screens show beside it. */
  readonly children: ReactNode;
}

/**
 * The top of the Leagues page for a player with leagues. On phones, Create, Join and Find sit
 * under the title as round buttons. Create goes to its own page. Join and Find open their field
 * under the header, one at a time, and close it when pressed again. Without JavaScript the links
 * load the page with the field open or closed.
 */
export function LeagueActions({ joinOpen, searching, query, show, children }: LeagueActionsProps) {
  const [open, setOpen] = useState<'join' | 'find' | null>(
    joinOpen ? 'join' : searching ? 'find' : null,
  );
  const [wasSearching, setWasSearching] = useState(searching);
  const router = useRouter();
  const panelId = useId();

  // The search can also end from outside, as when the player presses the Leagues tab.
  if (searching !== wasSearching) {
    setWasSearching(searching);
    if (!searching && open === 'find') setOpen(null);
  }

  const toggleJoin = () => {
    setOpen(open === 'join' ? null : 'join');
    // The list goes back to every league, since the search field is gone.
    if (open === 'find') router.replace('/leagues', { scroll: false });
  };

  const toggleFind = () => {
    setOpen(open === 'find' ? null : 'find');
    router.replace(open === 'find' ? '/leagues' : '/leagues?search=1', { scroll: false });
  };

  return (
    <>
      <div className={[styles.band, headerBandClassName('phone')].join(' ')}>
        <div className={[styles.bandInner, styles.withPools].join(' ')}>
          {children}
          <div className={styles.quickActions}>
            <Link href="/leagues/new" className={styles.quickAction} aria-label="Create a league">
              <span className={styles.quickCircle}>
                <Icon name="plus" />
              </span>
              Create
            </Link>
            <Link
              href={open === 'join' ? '/leagues' : '/leagues?join=1'}
              scroll={false}
              className={styles.quickAction}
              aria-label="Join with a link or code"
              aria-expanded={open === 'join'}
              aria-controls={open === 'join' ? panelId : undefined}
              onClick={(event) => {
                event.preventDefault();
                toggleJoin();
              }}
            >
              <span className={styles.quickCircle}>
                <Icon name="link" />
              </span>
              Join
            </Link>
            <Link
              href={open === 'find' ? '/leagues' : '/leagues?search=1'}
              scroll={false}
              className={styles.quickAction}
              aria-label="Find a league"
              aria-expanded={open === 'find'}
              aria-controls={open === 'find' ? panelId : undefined}
              onClick={(event) => {
                event.preventDefault();
                toggleFind();
              }}
            >
              <span className={styles.quickCircle}>
                <Icon name="search" />
              </span>
              Find
            </Link>
          </div>
        </div>
      </div>
      {open !== null && (
        <div id={panelId} className={styles.quickPanel}>
          {open === 'join' ? (
            <JoinRow />
          ) : (
            <LeagueSearchForm query={query} show={show} focusOnMount />
          )}
        </div>
      )}
    </>
  );
}
