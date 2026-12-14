'use client';

import { Badge, RoundTitle, Sheet, SheetItem } from '@kickoff/ui';
import { useRef, useState } from 'react';

import { AppLink } from '../../../../lib/nav.tsx';
import { LiveInfoButton } from './LiveInfoButton.tsx';

import type { RoundLink, RoundState } from '@kickoff/ui';

/** A round in the list: its name, link and a quiet second line ("Sat 6 Dec · Finished"). */
export interface RoundOption {
  readonly id: string;
  readonly label: string;
  readonly href: string;
  readonly detail: string;
}

export interface RoundSwitcherProps {
  readonly title: string;
  readonly state: RoundState;
  readonly currentId: string;
  readonly previous?: RoundLink;
  readonly next?: RoundLink;
  /** Latest first, so this week is at the top. */
  readonly rounds: readonly RoundOption[];
  readonly roundLabel: string;
  /** Whether this round's picks came from an import (#45). */
  readonly imported?: boolean;
  readonly className?: string;
}

/** The round heading on Results, and the list of rounds its title opens. */
export function RoundSwitcher({
  title,
  state,
  currentId,
  previous,
  next,
  rounds,
  roundLabel,
  imported = false,
  className,
}: RoundSwitcherProps) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <RoundTitle
        className={className}
        title={title}
        state={state}
        stateInfo={
          <>
            {state === 'live' && <LiveInfoButton />}
            {imported && <Badge kind="neutral">Imported</Badge>}
          </>
        }
        previous={previous}
        next={next}
        onOpen={() => {
          setOpen(true);
        }}
        expanded={open}
        buttonRef={buttonRef}
        linkAs={AppLink}
      />
      <Sheet
        open={open}
        onClose={() => {
          setOpen(false);
        }}
        title={`Pick a ${roundLabel.toLowerCase()}`}
        anchorRef={buttonRef}
        hideTitleWhenAnchored
      >
        {rounds.map((round) => (
          <SheetItem
            key={round.id}
            href={round.href}
            linkAs={AppLink}
            current={round.id === currentId}
            detail={round.detail}
          >
            {round.label}
          </SheetItem>
        ))}
      </Sheet>
    </>
  );
}
