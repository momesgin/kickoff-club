'use client';

import { FilterChips, Icon, TextField } from '@kickoff/ui';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import styles from './pools.module.css';

import type { Route } from 'next';

export type LeagueFilter = 'all' | 'private' | 'public';

interface LeagueSearchProps {
  /** Whether the page has a search or a filter. */
  readonly open: boolean;
  readonly query: string;
  readonly show: LeagueFilter;
}

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'private', label: 'Private' },
  { value: 'public', label: 'Public' },
] as const;

const searchHref = (query: string, show: LeagueFilter) =>
  `/leagues?${new URLSearchParams({ q: query, show }).toString()}` as Route;

/** How long typing pauses before the list follows it. */
const TYPING_PAUSE_MS = 300;

interface LeagueSearchFormProps extends Pick<LeagueSearchProps, 'query' | 'show'> {
  readonly focusOnMount?: boolean;
  /** Adds a close button beside the field that calls this. */
  readonly onClose?: () => void;
  readonly className?: string;
}

/**
 * The search field with its filters. It is a plain form, so without JavaScript pressing Enter
 * loads the page with the results.
 */
export function LeagueSearchForm({
  query,
  show,
  focusOnMount = false,
  onClose,
  className,
}: LeagueSearchFormProps) {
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
    <form
      role="search"
      action="/leagues"
      className={[styles.searchForm, className].filter(Boolean).join(' ')}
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
          focusOnMount={focusOnMount}
          className={styles.searchField}
          onChange={(event) => {
            textRef.current = event.currentTarget.value;
            clearTimeout(typingRef.current);
            typingRef.current = setTimeout(follow, TYPING_PAUSE_MS);
          }}
        />
        {onClose && (
          <Link
            href="/leagues"
            scroll={false}
            className={styles.searchToggle}
            aria-label="Close search"
            onClick={() => {
              clearTimeout(typingRef.current);
              onClose();
            }}
          >
            <Icon name="close" className={styles.searchIcon} />
          </Link>
        )}
      </div>
      <FilterChips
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
  );
}

/**
 * Search and filters on the Leagues page (#530). On wide screens there is room, so they always
 * show. On phones, a player with no leagues opens them with the search button here; with leagues,
 * Find in the header does it (LeagueActions).
 */
export function LeagueSearch({ open: openAtStart, query, show }: LeagueSearchProps) {
  const [open, setOpen] = useState(openAtStart);
  const [wasOpen, setWasOpen] = useState(openAtStart);
  const [visit, setVisit] = useState(0);

  // The page follows the search. Starting one keeps the same field, so the cursor stays in it.
  // Leaving it, as from the Leagues tab, starts again with an empty field.
  if (wasOpen !== openAtStart) {
    setWasOpen(openAtStart);
    setOpen(openAtStart);
    if (!openAtStart) setVisit(visit + 1);
  }

  return (
    <div className={styles.search}>
      {!open && (
        <div className={styles.searchBar}>
          <Link
            href="/leagues?search=1"
            scroll={false}
            className={styles.searchToggle}
            aria-label="Search leagues"
            onClick={(event) => {
              event.preventDefault();
              setOpen(true);
            }}
          >
            <Icon name="search" className={styles.searchIcon} />
          </Link>
        </div>
      )}
      <LeagueSearchForm
        key={visit}
        query={query}
        show={show}
        focusOnMount={open && !openAtStart}
        className={open ? undefined : styles.searchClosed}
        onClose={() => {
          setOpen(false);
        }}
      />
    </div>
  );
}
