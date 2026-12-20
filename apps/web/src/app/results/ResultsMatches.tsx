'use client';

import { Divider, MatchPicks, ResultsCard, Sheet } from '@kickoff/ui';
import { useState } from 'react';

import styles from './results.module.css';

import type { MatchPicksView, ResultGroup } from '../../lib/results/view.ts';

export interface ResultsMatchesProps {
  readonly groups: readonly ResultGroup[];
  /** Who picked what, by match id. Only once the round's picks are open; until then cards don't open. */
  readonly sheets?: Readonly<Record<string, MatchPicksView>>;
}

/** The round's result cards. Once picks are open, tapping a card shows who picked what in it. */
export function ResultsMatches({ groups, sheets }: ResultsMatchesProps) {
  const [open, setOpen] = useState(false);
  // Kept after closing, so the sheet keeps its content while it slides away.
  const [shown, setShown] = useState<string>();
  const sheet = shown === undefined ? undefined : sheets?.[shown];
  const cards = groups.flatMap((group) => group.cards);
  const card = cards.find((candidate) => candidate.id === shown);

  return (
    <>
      {groups.map((group) => (
        <section key={group.label} className={styles.group}>
          <Divider as="h3" label={group.label} />
          {group.cards.map(({ id, ...props }) => {
            const picks = sheets?.[id];
            return (
              <ResultsCard
                key={id}
                {...props}
                {...(picks && {
                  onSelect: () => {
                    setShown(id);
                    setOpen(true);
                  },
                  selectLabel: `See who picked what in ${picks.title}`,
                })}
              />
            );
          })}
        </section>
      ))}
      {sheet && card && (
        <Sheet
          open={open}
          onClose={() => {
            setOpen(false);
          }}
          title={sheet.title}
          subtitle={sheet.subtitle}
          centred
        >
          <MatchPicks
            home={card.home}
            away={card.away}
            players={sheet.players}
            mode={sheet.mode}
            {...(sheet.winner && { winner: sheet.winner })}
          />
        </Sheet>
      )}
    </>
  );
}
