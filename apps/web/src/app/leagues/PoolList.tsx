'use client';

import { buttonClassName, PoolRow, Sheet, SheetItem } from '@kickoff/ui';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

import { AppLink } from '../../lib/nav.tsx';
import { WideLink } from '../_shared/WideLink.tsx';
import styles from './pools.module.css';
import { PublicLeagueRow } from './PublicLeagueRow.tsx';

import type { PoolListRow, PoolStats, YourPoolsView } from '../../lib/pools/view.ts';
import type { PublicLeague } from './PublicLeagueRow.tsx';
import type { LinkProps } from '@kickoff/ui';
import type { Route } from 'next';

export interface PendingLeague {
  readonly poolId: string;
  readonly name: string;
  readonly href: string;
}

interface PoolListProps {
  readonly rows: YourPoolsView['rows'];
  /** How many of those rows show before "Show all". */
  readonly shown: number;
  /** Private leagues whose admin hasn't let the player in yet. */
  readonly pending?: readonly PendingLeague[];
  /** The player's public leagues, which always show. */
  readonly publicRows?: YourPoolsView['rows'];
  /** Public leagues the player isn't in, each with a Join button. */
  readonly joinable?: readonly PublicLeague[];
  /** Every row from the start, as when the page is opened with `?all`. */
  readonly open?: boolean;
  /** The list's name for screen readers. */
  readonly label?: string;
  /** Where the button goes without JavaScript: this page with every row of this list showing. */
  readonly allHref?: Route;
  /** What the button counts, e.g. "Show all 9 finished pools". */
  readonly noun?: string;
}

const forRow = ({ menu: _menu, stats, ...row }: PoolListRow) => ({
  ...row,
  ...(stats && { footer: <PoolStatsLine stats={stats} /> }),
});

/** Place, points and picks on the card, shown on wide screens only (#556). */
function PoolStatsLine({ stats }: { readonly stats: PoolStats }) {
  return (
    <span className={styles.cardStats}>
      {stats.place !== undefined && (
        <span className={styles.stat}>
          <span className={styles.statLabel}>Your place</span>
          <span className={styles.statValue}>{stats.place}</span>
        </span>
      )}
      {stats.points !== undefined && (
        <span className={styles.stat}>
          <span className={styles.statLabel}>Points</span>
          <span className={styles.statValue}>{stats.points}</span>
        </span>
      )}
      {stats.picks !== undefined && <span className={styles.statNote}>{stats.picks}</span>}
    </span>
  );
}

/** Invite players: its page on phones, and the popup over Members on wide screens (#708). */
const InviteLink = ({ href, ...props }: LinkProps) => (
  <WideLink {...props} href={href} wideHref={href.replace(/invite$/u, 'manage/members?invite=1')} />
);

/**
 * One of the player's leagues, with its ⋮ menu: the bottom sheet on phones, and a dropdown under
 * the button on wide screens, like the info button on My picks (#681). The dropdown doesn't show
 * the league's name, since the card beside it does.
 */
function LeagueRow({ row }: { readonly row: PoolListRow }) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <PoolRow
        {...forRow(row)}
        linkAs={AppLink}
        optionsRef={buttonRef}
        optionsOpen={open}
        onOptions={() => {
          setOpen(true);
        }}
      />
      <Sheet
        open={open}
        onClose={() => {
          setOpen(false);
        }}
        title={row.name}
        anchorRef={buttonRef}
        hideTitleWhenAnchored
      >
        {row.menu.map((item) => (
          <SheetItem
            key={item.href}
            href={item.href}
            linkAs={item.invite ? InviteLink : AppLink}
            {...(item.danger && { kind: 'danger' })}
          >
            {item.label}
          </SheetItem>
        ))}
      </Sheet>
    </>
  );
}

/**
 * The leagues on the Leagues page as one list: private ones, then public ones, with those to join
 * last (#677). With many private leagues only the first few show, with a button for the rest
 * (#414). Without JavaScript the button loads the page with every league showing. Each of the
 * player's leagues has a menu (#438).
 */
export function PoolList({
  rows,
  shown,
  pending,
  publicRows,
  joinable,
  open: openAtStart = false,
  label = 'Leagues',
  allHref = '/leagues?all=1',
  noun = 'private leagues',
}: PoolListProps) {
  const [open, setOpen] = useState(openAtStart);
  const listRef = useRef<HTMLUListElement>(null);
  const pressedRef = useRef(false);
  const visible = open ? rows : rows.slice(0, shown);

  // The button goes away when pressed, so keyboard focus moves to the first pool it showed.
  useEffect(() => {
    if (!open || !pressedRef.current) return;
    pressedRef.current = false;
    listRef.current?.children[shown]?.querySelector('a')?.focus();
  }, [open, shown]);

  const mine = (row: PoolListRow) => (
    <li key={row.href}>
      <LeagueRow row={row} />
    </li>
  );

  return (
    <ul ref={listRef} className={styles.list} aria-label={label}>
      {visible.map(mine)}
      {visible.length < rows.length && (
        <li className={styles.showAll}>
          <Link
            href={allHref}
            scroll={false}
            className={buttonClassName({ kind: 'outline', fullWidth: true })}
            onClick={(event) => {
              event.preventDefault();
              pressedRef.current = true;
              setOpen(true);
            }}
          >
            {`Show all ${String(rows.length)} ${noun}`}
          </Link>
        </li>
      )}
      {pending?.map((league) => (
        <li key={league.poolId}>
          <PoolRow
            name={league.name}
            meta="Pending · waiting for the admin to approve"
            href={league.href}
            linkAs={AppLink}
          />
        </li>
      ))}
      {publicRows?.map(mine)}
      {joinable?.map((league) => (
        <li key={league.poolId}>
          <PublicLeagueRow league={league} />
        </li>
      ))}
    </ul>
  );
}
