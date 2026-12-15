'use client';

import { buttonClassName, PoolRow } from '@kickoff/ui';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

import { AppLink } from '../../lib/nav.tsx';
import styles from './pools.module.css';

import type { YourPoolsView } from '../../lib/pools/view.ts';
import type { Route } from 'next';

interface PoolListProps {
  readonly rows: YourPoolsView['rows'];
  /** How many rows show before "Show all". */
  readonly shown: number;
  /** Every row from the start, as when the page is opened with `?all`. */
  readonly open?: boolean;
  /** The list's name for screen readers. */
  readonly label?: string;
  /** Where the button goes without JavaScript: this page with every row of this list showing. */
  readonly allHref?: Route;
  /** What the button counts, e.g. "Show all 9 finished pools". */
  readonly noun?: string;
}

/**
 * The player's pools on Your pools. With many pools only the first few show, with a button for
 * the rest (#414). Without JavaScript the button loads the page with every pool showing.
 */
export function PoolList({
  rows,
  shown,
  open: openAtStart = false,
  label = 'Your pools',
  allHref = '/pools?all=1',
  noun = 'pools',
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

  return (
    <>
      <ul ref={listRef} className={styles.list} aria-label={label}>
        {visible.map((row) => (
          <li key={row.href}>
            <PoolRow {...row} linkAs={AppLink} />
          </li>
        ))}
      </ul>
      {visible.length < rows.length && (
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
      )}
    </>
  );
}
