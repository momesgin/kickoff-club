import { useState } from 'react';
import { expect, fn, userEvent, waitFor } from 'storybook/test';

import { sampleLogo } from '../shared/sample-logos.ts';
import { MatchRow } from './MatchRow.tsx';

import type { ScoreValue } from '../ScoreInput/ScoreInput.tsx';
import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Match/MatchRow',
  component: MatchRow,
  args: {
    home: { name: 'Arsenal', colour: '#db0007' },
    away: { name: 'Everton', colour: '#003399' },
    onChange: fn(),
  },
  decorators: [
    (Story, { parameters }) => (
      <div style={{ maxWidth: parameters.wide === true ? '47.5rem' : 'var(--size-input)' }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof MatchRow>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Open for picks: just the toggle, no status line. */
export const Open: Story = {
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByText('Arsenal'));
    await expect(args.onChange).toHaveBeenLastCalledWith('home');
  },
};

export const Locked: Story = {
  args: { status: 'locked', defaultValue: 'away', note: 'Kicked off 15:00. Your pick is sealed.' },
  play: async ({ canvas }) => {
    const group = canvas.getByRole('group');
    await expect(group).toHaveAccessibleDescription(
      'Locked Kicked off 15:00. Your pick is sealed.',
    );
    for (const radio of canvas.getAllByRole('radio')) await expect(radio).toBeDisabled();
  },
};

export const Postponed: Story = {
  args: { status: 'postponed', note: 'New date to be confirmed' },
};

/** A pick that couldn't be saved yet: the note takes the warning colour. */
export const NotSaved: Story = {
  args: { defaultValue: 'home', note: 'Not saved yet. Trying again.', noteTone: 'warning' },
};

/** A player in a home/away league: the Home and Away pick, with score boxes between (#468). */
export const WithScore: Story = {
  args: { defaultValue: 'home', score: { home: 2, away: 1 }, onScoreChange: fn() },
  play: async ({ args, canvas }) => {
    await userEvent.clear(canvas.getByRole('textbox', { name: 'Everton goals' }));
    await expect(args.onScoreChange).toHaveBeenLastCalledWith({ home: 2, away: null });
  },
};

/** A player in score leagues only: no circles. An empty row starts at 0 : 0 with one tap (#481). */
export const ScoreOnly: Story = {
  args: { taps: false, score: { home: null, away: null }, onScoreChange: fn() },
  play: async ({ args, canvas }) => {
    await expect(canvas.queryAllByRole('radio')).toEqual([]);
    await userEvent.click(canvas.getByRole('button', { name: /^Pick a score/ }));
    await expect(args.onScoreChange).toHaveBeenLastCalledWith({ home: 0, away: 0 });
  },
};

/**
 * The first tap grows the card open: the dash rolls up, the 0 rolls in and the buttons fade in.
 * Clear plays it the other way. The card's height only goes one way each time (#630).
 */
export const ScoreOnlyStart: Story = {
  args: { taps: false },
  render: function Render(args) {
    const [score, setScore] = useState<ScoreValue>({ home: null, away: null });
    return (
      <MatchRow
        {...args}
        score={score}
        onScoreChange={setScore}
        onClear={() => {
          setScore({ home: null, away: null });
        }}
      />
    );
  },
  play: async ({ canvas, canvasElement }) => {
    // The row's height each time it changes, and where the number then is in its capsule.
    const heights: number[] = [];
    const numberTops = new Set<number>();
    const row = canvasElement.firstElementChild ?? canvasElement;
    const observer = new ResizeObserver(() => {
      heights.push(Math.round(row.getBoundingClientRect().height));
      const number = row.querySelector('input');
      if (number) numberTops.add(number.offsetTop);
    });
    observer.observe(row);
    const settled = () =>
      Promise.allSettled(
        canvasElement.getAnimations({ subtree: true }).map((each) => each.finished),
      );

    await userEvent.click(canvas.getByRole('button', { name: /^Pick a score/ }));
    await expect(canvas.getByRole('button', { name: 'Arsenal goals, increase' })).toHaveFocus();
    await settled();
    await expect(heights).toEqual(heights.toSorted((a, b) => a - b));

    heights.splice(0, heights.length, Math.round(row.getBoundingClientRect().height));
    await userEvent.click(canvas.getByRole('button', { name: 'Clear pick: Arsenal v Everton' }));
    await expect(await canvas.findByRole('button', { name: /^Pick a score/ })).toBeInTheDocument();
    await expect(heights).toEqual(heights.toSorted((a, b) => b - a));
    // The number stays in one place while its capsule grows and shrinks.
    await expect(numberTops.size).toBe(1);
    observer.disconnect();
  },
};

/** A picked score: plus above and minus below each number, and the Clear button that takes it back. */
export const ScoreOnlyPicked: Story = {
  args: { taps: false, score: { home: 2, away: 1 }, onScoreChange: fn(), onClear: fn() },
  play: async ({ args, canvas }) => {
    // A score that was already picked shows at once: only the first tap grows the card open.
    const plus = canvas.getByRole('button', { name: 'Arsenal goals, increase' });
    await expect(plus.parentElement && getComputedStyle(plus.parentElement).animationName).toBe(
      'none',
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Everton goals, increase' }));
    await expect(args.onScoreChange).toHaveBeenLastCalledWith({ home: 2, away: 2 });
    await userEvent.click(canvas.getByRole('button', { name: 'Clear pick: Arsenal v Everton' }));
    await waitFor(() => expect(args.onClear).toHaveBeenCalledOnce());
  },
};

/**
 * Raised cards with kit colours (#482): bright, white and very dark kits, picked and empty. Aston
 * Villa and Everton glow in a lighter tone of their colour on the dark card (#501).
 */
export const ScoreOnlyKits: Story = {
  args: { taps: false, score: { home: 2, away: 1 }, onScoreChange: fn() },
  render: (args) => (
    <div style={{ display: 'grid', gap: 'var(--space-12)' }}>
      <MatchRow {...args} />
      <MatchRow
        {...args}
        home={{ name: 'Fulham', colour: '#ffffff' }}
        away={{ name: 'Newcastle', colour: '#241f20' }}
        score={{ home: 0, away: 0 }}
      />
      <MatchRow
        {...args}
        home={{ name: 'Wolves', colour: '#fdb913' }}
        away={{ name: 'Man City', colour: '#6cabdd' }}
        score={{ home: null, away: null }}
      />
      <MatchRow
        {...args}
        home={{ name: 'Aston Villa', colour: '#670e36' }}
        away={{ name: 'Everton', colour: '#003399' }}
        score={{ home: 1, away: 1 }}
      />
    </div>
  ),
};

/**
 * A team with an uploaded logo shows it big and faded behind its side, under a weaker kit glow
 * (#552). A team with a shirt has the full glow, as on the second card's home side.
 */
export const ScoreOnlyLogos: Story = {
  args: { taps: false, score: { home: 2, away: 1 }, onScoreChange: fn(), onClear: fn() },
  render: (args) => (
    <div style={{ display: 'grid', gap: 'var(--space-12)' }}>
      <MatchRow
        {...args}
        home={{ name: 'Reds', colour: '#db0007', logo: sampleLogo('#db0007', 'R') }}
        away={{ name: 'Blues', colour: '#034694', logo: sampleLogo('#034694', 'B') }}
      />
      <MatchRow
        {...args}
        home={{ name: 'Brentford', colour: '#e30613' }}
        away={{ name: 'Whites', colour: '#ffffff', logo: sampleLogo('#ffffff', 'W', '#1d428a') }}
        score={{ home: null, away: null }}
      />
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('group', { name: 'Reds vs Blues' })).toBeVisible();
  },
};

/**
 * On a wide card the logos and names are bigger and side by side (#657). The card is as tall as
 * on a phone, and a name too long for its side still truncates.
 */
export const ScoreOnlyWide: Story = {
  parameters: { wide: true },
  args: {
    taps: false,
    home: { name: 'Reds', colour: '#db0007', logo: sampleLogo('#db0007', 'R') },
    away: { name: 'Blues', colour: '#034694', logo: sampleLogo('#034694', 'B') },
    score: { home: null, away: null },
    onScoreChange: fn(),
    onClear: fn(),
  },
  render: (args) => (
    <div style={{ display: 'grid', gap: 'var(--space-12)' }}>
      <MatchRow {...args} />
      <div style={{ maxWidth: 'var(--size-input)' }}>
        <MatchRow
          {...args}
          home={{ name: 'Arsenal', colour: '#db0007' }}
          away={{ name: 'Everton', colour: '#003399' }}
        />
      </div>
      <MatchRow
        {...args}
        home={{ name: 'Wolverhampton Wanderers', colour: '#fdb913' }}
        away={{ name: 'Brighton & Hove Albion', colour: '#0057b8' }}
        score={{ home: 20, away: 12 }}
      />
    </div>
  ),
  play: async ({ canvas }) => {
    const wide = canvas.getByRole('button', { name: /Reds/ });
    const narrow = canvas.getByRole('button', { name: /Arsenal/ });
    await expect(wide.offsetWidth).toBeGreaterThan(narrow.offsetWidth);
    await expect(wide.offsetHeight).toBe(narrow.offsetHeight);
    const wideName = canvas.getByText('Reds');
    const narrowName = canvas.getByText('Arsenal');
    await expect(parseFloat(getComputedStyle(wideName).fontSize)).toBeGreaterThan(
      parseFloat(getComputedStyle(narrowName).fontSize),
    );
  },
};

/**
 * A pick made on another device (#619): frosted glass covers the card. The first tap only takes
 * the glass off, so the saved pick still counts; the next one starts a new score.
 */
export const ScoreOnlyCovered: Story = {
  args: {
    taps: false,
    home: { name: 'Reds', colour: '#db0007', logo: sampleLogo('#db0007', 'R') },
    away: { name: 'Blues', colour: '#034694', logo: sampleLogo('#034694', 'B') },
    score: { home: null, away: null },
    cover: 'Picked on another device',
    onScoreChange: fn(),
  },
  play: async ({ args, canvas }) => {
    const covered = canvas.getByRole('button', {
      name: 'Reds v Blues Picked on another device Tap to change',
    });
    const { height } = covered.getBoundingClientRect();
    await userEvent.click(covered);
    await expect(args.onScoreChange).not.toHaveBeenCalled();
    const empty = canvas.getByRole('button', { name: /Your saved pick counts until then/ });
    await expect(empty).toHaveFocus();
    // The list doesn't move when the glass comes off.
    await expect(empty.getBoundingClientRect().height).toBe(height);
    await userEvent.click(empty);
    await expect(args.onScoreChange).toHaveBeenLastCalledWith({ home: 0, away: 0 });
  },
};

/** Covered cards in a list: two in a row, white and dark kits, next to a picked and an empty card. */
export const ScoreOnlyCoveredList: Story = {
  args: { taps: false, score: { home: null, away: null }, onScoreChange: fn(), onClear: fn() },
  render: (args) => (
    <div style={{ display: 'grid', gap: 'var(--space-12)' }}>
      <MatchRow {...args} cover="Picked on another device" />
      <MatchRow
        {...args}
        home={{ name: 'Fulham', colour: '#ffffff' }}
        away={{ name: 'Newcastle', colour: '#241f20' }}
        cover="Picked on another device"
      />
      <MatchRow {...args} score={{ home: 2, away: 1 }} />
      <MatchRow {...args} />
    </div>
  ),
};

/** Long names on the glass at 320px: the names truncate, the logos keep their size. */
export const ScoreOnlyCoveredStress: Story = {
  args: {
    taps: false,
    home: { name: 'Wolverhampton Wanderers', colour: '#fdb913' },
    away: { name: 'Brighton & Hove Albion', colour: '#0057b8' },
    score: { home: null, away: null },
    cover: 'Picked on another device',
    onScoreChange: fn(),
  },
  globals: { viewport: { value: 'narrow' } },
};

export const ScoreLocked: Story = {
  args: {
    taps: false,
    status: 'locked',
    score: { home: 1, away: 1 },
    note: 'Locked. Your score is sealed until kickoff.',
  },
};

/** Long names at 320px next to the capsules: the names truncate, the capsules keep their size. */
export const ScoreOnlyStress: Story = {
  args: {
    taps: false,
    home: { name: 'Wolverhampton Wanderers', colour: '#fdb913' },
    away: { name: 'Brighton & Hove Albion', colour: '#0057b8' },
    score: { home: 20, away: 12 },
    onScoreChange: fn(),
    note: 'Not saved yet. Trying again.',
    noteTone: 'warning',
  },
  globals: { viewport: { value: 'narrow' } },
};

/** Long names and score boxes at 320px: the names truncate, the boxes keep their size. */
export const ScoreStress: Story = {
  args: {
    home: { name: 'Wolverhampton Wanderers', colour: '#fdb913' },
    away: { name: 'Brighton & Hove Albion', colour: '#0057b8' },
    defaultValue: 'away',
    score: { home: 20, away: 12 },
    note: 'Away filled in from your score.',
  },
  globals: { viewport: { value: 'narrow' } },
};

/** Long names and a long note wrap under the toggle at 320px. */
export const Stress: Story = {
  args: {
    home: { name: 'Wolverhampton Wanderers', colour: '#fdb913' },
    away: { name: 'Brighton & Hove Albion', colour: '#0057b8' },
    status: 'postponed',
    note: 'Moved because of the cup replay. Picks for this match will open again once the new date is set.',
  },
  globals: { viewport: { value: 'narrow' } },
};
