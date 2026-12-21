'use client';

import { buttonClassName, Icon, SegmentedControl, TextField } from '@kickoff/ui';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import styles from './pools.module.css';

import type { Route } from 'next';

export type LeagueFilter = 'all' | 'mine' | 'public';

interface LeagueSearchProps {
  /** Open from the start: the page was loaded with a search or a filter. */
  readonly open: boolean;
  readonly query: string;
  readonly show: LeagueFilter;
}

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'mine', label: 'Mine' },
  { value: 'public', label: 'Public' },
] as const;

const searchHref = (query: string, show: LeagueFilter) =>
  `/leagues?${new URLSearchParams({ q: query, show }).toString()}` as Route;

/** How long typing pauses before the list follows it. */
const TYPING_PAUSE_MS = 300;

/**
 * Search and filters on the Leagues page (#530). On phones they stay hidden behind a search
 * button until it is pressed; on wide screens there is room, so they always show. It is a plain
 * form, so without JavaScript pressing Enter loads the page with the results.
 */
export function LeagueSearch({ open: openAtStart, query, show }: LeagueSearchProps) {
  const [open, setOpen] = useState(openAtStart);
  const router = useRouter();
  const textRef = useRef(query);
  const filterRef = useRef(show);
  const typingRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(
    () => () => {
      clearTimeout(typingRef.current);
    },
    [],
  );

  const follow = () => {
    clearTimeout(typingRef.current);
    router.replace(searchHref(textRef.current, filterRef.current), { scroll: false });
  };

  return (
    <div className={styles.search}>
      {!open && (
        <div className={styles.searchBar}>
          <Link
            href="/leagues?search=1"
            scroll={false}
            className={[buttonClassName({ kind: 'outline' }), styles.searchToggle].join(' ')}
            aria-label="Search leagues"
            onClick={(event) => {
              event.preventDefault();
              setOpen(true);
            }}
          >
            <Icon name="search" />
          </Link>
        </div>
      )}
      <form
        role="search"
        action="/leagues"
        className={[styles.searchForm, !open && styles.searchClosed].filter(Boolean).join(' ')}
        onSubmit={(event) => {
          event.preventDefault();
          follow();
        }}
      >
        <div className={styles.searchRow}>
          <TextField
            type="search"
            name="q"
            label="Search leagues"
            hideLabel
            placeholder="Search leagues"
            defaultValue={query}
            autoComplete="off"
            enterKeyHint="search"
            maxLength={40}
            focusOnMount={open && !openAtStart}
            className={styles.searchField}
            onChange={(event) => {
              textRef.current = event.currentTarget.value;
              clearTimeout(typingRef.current);
              typingRef.current = setTimeout(follow, TYPING_PAUSE_MS);
            }}
          />
          <Link
            href="/leagues"
            scroll={false}
            className={[buttonClassName({ kind: 'outline' }), styles.searchToggle].join(' ')}
            aria-label="Close search"
            onClick={() => {
              clearTimeout(typingRef.current);
              setOpen(false);
            }}
          >
            <Icon name="close" />
          </Link>
        </div>
        <SegmentedControl
          legend="Show leagues"
          name="show"
          options={FILTERS}
          defaultValue={show}
          onChange={(value) => {
            filterRef.current = value;
            follow();
          }}
        />
      </form>
    </div>
  );
}
