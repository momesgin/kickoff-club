'use client';

import { Button, EmptyState, Sheet } from '@kickoff/ui';
import Link from 'next/link';
import { createContext, use, useCallback, useRef, useState } from 'react';

import { opensPopup } from '../../../../_shared/WideLink.tsx';
import { compareAction } from './actions.ts';
import styles from './compare.module.css';
import { CompareContent } from './CompareContent.tsx';

import type { CompareView } from '../../../../../lib/compare/view.ts';
import type { LinkProps } from '@kickoff/ui';
import type { Route } from 'next';
import type { ReactNode } from 'react';

/** Who the popup compares you with. */
interface Player {
  readonly membershipId: string;
  readonly name: string;
}

const OpenCompareContext = createContext<(player: Player) => void>(() => undefined);

/**
 * A name in the table: the compare page on phones, and the popup on wide screens (#709). Goes in
 * the table's `linkAs`, inside a `ComparePopup`.
 */
export function CompareLink({ href, children, ...props }: LinkProps) {
  const open = use(OpenCompareContext);
  return (
    <Link
      href={href as Route}
      {...props}
      onClick={(event) => {
        if (!opensPopup(event)) return;
        event.preventDefault();
        open({
          membershipId: href.slice(href.lastIndexOf('/') + 1),
          name: event.currentTarget.textContent,
        });
      }}
    >
      {children}
    </Link>
  );
}

/**
 * The popup that compares you with another player, over the table around it (#709). It opens at
 * once with the player's name and loads the rest, each time, so it is never older than the click.
 */
export function ComparePopup({
  poolId,
  children,
}: {
  readonly poolId: string;
  readonly children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  // Kept while the popup closes, so it doesn't empty on its way out.
  const [player, setPlayer] = useState<Player>();
  const [view, setView] = useState<CompareView | 'loading' | 'failed'>('loading');
  /** The latest request: an answer for a player clicked before is dropped. */
  const latestRef = useRef(0);

  const load = useCallback(
    async (next: Player) => {
      latestRef.current += 1;
      const request = latestRef.current;
      setView('loading');
      const answer = await compareAction(poolId, next.membershipId).catch(() => null);
      if (request === latestRef.current) setView(answer ?? 'failed');
    },
    [poolId],
  );
  const openFor = useCallback(
    (next: Player) => {
      setPlayer(next);
      setOpen(true);
      void load(next);
    },
    [load],
  );

  const small = view === 'failed' || (view !== 'loading' && view.shared === undefined);
  return (
    <OpenCompareContext value={openFor}>
      {children}
      {player && (
        <Sheet
          open={open}
          onClose={() => {
            setOpen(false);
          }}
          title={`You and ${player.name}`}
          size={small ? 'medium' : 'large'}
          closeButton
        >
          {view === 'loading' ? (
            <div className={styles.loading} aria-busy="true">
              <span className={styles.spinner} aria-hidden="true" />
              <p className={styles.note} role="status">
                Loading…
              </p>
            </div>
          ) : view === 'failed' ? (
            <div className={styles.bare}>
              <EmptyState
                icon="close"
                heading="Couldn’t load this"
                body="Something went wrong. Try again in a moment."
                action={
                  <Button
                    kind="outline"
                    onClick={() => {
                      void load(player);
                    }}
                  >
                    Try again
                  </Button>
                }
              />
            </div>
          ) : (
            <CompareContent view={view} popup />
          )}
        </Sheet>
      )}
    </OpenCompareContext>
  );
}
