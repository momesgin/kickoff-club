'use client';

import { Divider, MatchPicks, PickList, ResultsCard, Sheet } from '@kickoff/ui';
import { useState } from 'react';

import { kickoffHeading } from '../../lib/picks/heading.ts';
import styles from './results.module.css';

import type { MatchPicksView, ResultGroup } from '../../lib/results/view.ts';
import type { MostPickedScore, PickListRow } from '@kickoff/ui';

export interface ResultsMatchesProps {
  readonly groups: readonly ResultGroup[];
  /** Who picked what, by match id. Only once the round's picks are open; until then cards don't open. */
  readonly sheets?: Readonly<Record<string, MatchPicksView>>;
  /**
   * Everyone's picks under each card, by match id, on a league's Picks tab (#496). With `lists`,
   * cards don't open; a big league's list holds only your row and a button opens the sheet.
   */
  readonly lists?: Readonly<Record<string, readonly PickListRow[]>>;
  /** `sides` in a home or away league. */
  readonly listMode?: 'scores' | 'sides';
  /** Players in a big league, for "See all 1,480 picks". Leave out for a small league. */
  readonly bigLeague?: number;
  /** A big league's most picked scores, by match id (#497). */
  readonly mostPicked?: Readonly<Record<string, readonly MostPickedScore[]>>;
  /** Whether each sealed match says so. Off where the page says it once (#594). */
  readonly sealedNote?: boolean;
}

/**
 * The round's result cards. Once picks are open, tapping a card shows who picked what in it, or,
 * on a league's Picks tab, each card lists how everyone picked it.
 */
export function ResultsMatches({
  groups,
  sheets,
  lists,
  listMode = 'scores',
  bigLeague,
  mostPicked,
  sealedNote = true,
}: ResultsMatchesProps) {
  const [open, setOpen] = useState(false);
  // Kept after closing, so the sheet keeps its content while it slides away.
  const [shown, setShown] = useState<string>();
  const sheet = shown === undefined ? undefined : sheets?.[shown];
  const cards = groups.flatMap((group) => group.cards);
  const card = cards.find((candidate) => candidate.id === shown);
  const openSheet = (id: string) => {
    setShown(id);
    setOpen(true);
  };

  return (
    <>
      {groups.map((group, index) => (
        <section key={group.label} className={styles.group}>
          <Divider as="h3" label={kickoffHeading(group.label, groups[index - 1]?.label)} />
          {group.cards.map(({ id, ...props }) => {
            const picks = sheets?.[id];
            const list = lists?.[id];
            if (list !== undefined) {
              const title = picks?.title ?? `${props.home.name} v ${props.away.name}`;
              return (
                <ResultsCard key={id} {...props}>
                  <PickList
                    label={`Picks in ${title}`}
                    mode={listMode}
                    rows={bigLeague === undefined ? list : list.filter((row) => row.you === true)}
                    {...(bigLeague !== undefined &&
                      mostPicked?.[id] && { mostPicked: mostPicked[id] })}
                    {...(bigLeague !== undefined &&
                      picks && {
                        more: {
                          label: `See all ${bigLeague.toLocaleString('en')} picks`,
                          onSelect: () => {
                            openSheet(id);
                          },
                        },
                      })}
                  />
                </ResultsCard>
              );
            }
            return (
              <ResultsCard
                key={id}
                {...props}
                sealedNote={sealedNote}
                {...(picks && {
                  onSelect: () => {
                    openSheet(id);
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
