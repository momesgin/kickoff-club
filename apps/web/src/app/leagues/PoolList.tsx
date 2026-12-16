'use client';

import { buttonClassName, PoolRow, Sheet, SheetItem } from '@kickoff/ui';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

import { AppLink } from '../../lib/nav.tsx';
import styles from './pools.module.css';

import type { PoolListRow, YourPoolsView } from '../../lib/pools/view.ts';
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

const withoutLeave = ({ leaveHref: _leaveHref, ...row }: PoolListRow) => row;

/**
 * The player's pools on Your pools. With many pools only the first few show, with a button for
 * the rest (#414). Without JavaScript the button loads the page with every pool showing. Each row
 * has a menu with Open pool and Leave pool (#438).
 */
export function PoolList({
  rows,
  shown,
  open: openAtStart = false,
  label = 'Your leagues',
  allHref = '/leagues?all=1',
  noun = 'leagues',
}: PoolListProps) {
  const [open, setOpen] = useState(openAtStart);
  const [menu, setMenu] = useState<PoolListRow | null>(null);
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
            <PoolRow
              {...withoutLeave(row)}
              linkAs={AppLink}
              onOptions={() => {
                setMenu(row);
              }}
            />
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
      <Sheet
        open={menu !== null}
        onClose={() => {
          setMenu(null);
        }}
        title={menu?.name ?? ''}
      >
        {menu && (
          <>
            <SheetItem href={menu.href} linkAs={AppLink}>
              Open league
            </SheetItem>
            {menu.leaveHref !== undefined && (
              <SheetItem href={menu.leaveHref} linkAs={AppLink} kind="danger">
                Leave league
              </SheetItem>
            )}
          </>
        )}
      </Sheet>
    </>
  );
}
