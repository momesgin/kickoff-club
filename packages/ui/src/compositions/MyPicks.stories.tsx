// A composition story: real components with fake data, not a component (see ./README.md).
import { Fragment, useState } from 'react';
import { expect, userEvent } from 'storybook/test';

import { Divider } from '../Divider/Divider.tsx';
import { MatchRow } from '../MatchRow/MatchRow.tsx';
import { SubmitBar } from '../SubmitBar/SubmitBar.tsx';
import styles from './compositions.module.css';

import type { MatchStatus } from '../MatchRow/MatchRow.tsx';
import type { Pick } from '../PickToggle/PickToggle.tsx';
import type { Meta, StoryObj } from '@storybook/react-vite';

interface Fixture {
  id: string;
  home: { name: string; colour: string };
  away: { name: string; colour: string };
  status?: MatchStatus;
  note?: string;
}

const kickoffs: { label: string; fixtures: Fixture[] }[] = [
  {
    label: 'Sat 13 Dec · 12:30',
    fixtures: [
      {
        id: 'che-eve',
        home: { name: 'Chelsea', colour: '#034694' },
        away: { name: 'Everton', colour: '#003399' },
      },
    ],
  },
  {
    label: 'Sat 13 Dec · 15:00',
    fixtures: [
      {
        id: 'ars-wol',
        home: { name: 'Arsenal', colour: '#db0007' },
        away: { name: 'Wolves', colour: '#fdb913' },
      },
      {
        id: 'bur-ful',
        home: { name: 'Burnley', colour: '#6c1d45' },
        away: { name: 'Fulham', colour: '#ffffff' },
        status: 'postponed',
        note: 'New date to be confirmed',
      },
      {
        id: 'new-bri',
        home: { name: 'Newcastle', colour: '#241f20' },
        away: { name: 'Brighton', colour: '#0057b8' },
      },
    ],
  },
];

const playable = kickoffs
  .flatMap((group) => group.fixtures)
  .filter((fixture) => fixture.status === undefined);

/** The My picks list put together: the saved picks tracker on top, then date headers and match rows, with live state. Each tap counts as saved. */
function MyPicks({ locked = false }: { locked?: boolean }) {
  const [picks, setPicks] = useState<Record<string, Pick>>({});

  return (
    <div className={styles.screen}>
      <SubmitBar
        title="Matchweek 15"
        titleAs="h2"
        detail={locked ? 'Locked at 12:30 Sat' : 'Saved · Locks in 1d 16h'}
        picked={Object.keys(picks).length}
        saved={Object.keys(picks).length}
        total={playable.length}
        allSaved={Object.keys(picks).length === playable.length}
        locked={locked}
      />
      <div className={styles.list}>
        {kickoffs.map((group) => (
          <Fragment key={group.label}>
            <Divider label={group.label} as="h3" />
            {group.fixtures.map((fixture) => (
              <MatchRow
                key={fixture.id}
                home={fixture.home}
                away={fixture.away}
                status={locked ? 'locked' : fixture.status}
                note={locked ? 'Kicked off. Your pick is sealed.' : fixture.note}
                name={fixture.id}
                value={picks[fixture.id] ?? null}
                onChange={(pick) => {
                  setPicks((current) => ({ ...current, [fixture.id]: pick }));
                }}
              />
            ))}
          </Fragment>
        ))}
      </div>
    </div>
  );
}

const meta = {
  title: 'Compositions/My picks',
  component: MyPicks,
  globals: { viewport: { value: 'phone' } },
} satisfies Meta<typeof MyPicks>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Pick every open match and the count turns green. The postponed one doesn't count. */
export const PickingAll: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent('0 of 3 saved');
    await userEvent.click(canvas.getByText('Everton'));
    await userEvent.click(canvas.getByText('Arsenal'));
    await expect(canvas.getByRole('status')).toHaveTextContent('2 of 3 saved');
    await userEvent.click(canvas.getByText('Brighton'));
    await expect(canvas.getByRole('status')).toHaveTextContent('All 3 saved');
  },
};

export const DeadlinePassed: Story = { args: { locked: true } };
