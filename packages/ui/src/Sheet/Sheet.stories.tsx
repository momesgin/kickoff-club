import { useRef, useState } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { Button } from '../Button/Button.tsx';
import { Divider } from '../Divider/Divider.tsx';
import { OptionItem } from '../OptionItem/OptionItem.tsx';
import { SheetItem } from '../SheetItem/SheetItem.tsx';
import { Sheet } from './Sheet.tsx';

import type { SheetProps } from './Sheet.tsx';
import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ReactNode } from 'react';

const pools = ['Sunday League', 'Office Picks', 'Family Cup'];

interface DemoProps extends Omit<SheetProps, 'open' | 'onClose' | 'children' | 'anchorRef'> {
  /** Start open, for screenshots and docs. */
  initiallyOpen?: boolean;
  /** Anchor the sheet to its trigger, so wide screens get a dropdown. */
  anchored?: boolean;
  trigger: string;
  onChoose?: (choice: string) => void;
  render: (close: (choice: string) => () => void) => ReactNode;
}

/** A trigger button and its sheet, with the open state a real screen would keep. */
function Demo({
  initiallyOpen = false,
  anchored = false,
  trigger,
  onChoose,
  render,
  ...sheet
}: DemoProps) {
  const [open, setOpen] = useState(initiallyOpen);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const close = (choice: string) => () => {
    onChoose?.(choice);
    setOpen(false);
  };

  return (
    <>
      <Button
        ref={triggerRef}
        kind="secondary"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setOpen(true);
        }}
      >
        {trigger}
      </Button>
      <Sheet
        {...sheet}
        open={open}
        onClose={() => {
          setOpen(false);
        }}
        anchorRef={anchored ? triggerRef : undefined}
      >
        {render(close)}
      </Sheet>
    </>
  );
}

const poolList = (close: (choice: string) => () => void) => (
  <>
    {pools.map((pool, index) => (
      <SheetItem key={pool} current={index === 0} onClick={close(pool)}>
        {pool}
      </SheetItem>
    ))}
    <Divider />
    <SheetItem onClick={close('all')}>All leagues · create or join</SheetItem>
  </>
);

const meta = {
  title: 'Overlay/Sheet',
  component: Demo,
  args: {
    title: 'Your leagues',
    trigger: 'Sunday League',
    render: poolList,
    onChoose: fn(),
  },
  argTypes: { render: { control: false } },
  globals: { viewport: { value: 'phone' } },
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

const dialog = () => within(document.body).queryByRole('dialog');

/** Phone pool switcher. Escape closes it and focus goes back to the button that opened it. */
export const PoolSwitcher: Story = {
  args: { anchored: true },
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole('button', { name: 'Sunday League' });
    await userEvent.click(trigger);
    const sheet = within(document.body).getByRole('dialog', { name: 'Your leagues' });
    await expect(sheet).toBeVisible();
    await expect(within(sheet).getByRole('button', { name: 'Sunday League' })).toHaveAttribute(
      'aria-current',
      'true',
    );
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(dialog()).toBeNull());
    await expect(trigger).toHaveFocus();
  },
};

/**
 * It opens as a modal dialog, so the browser makes the page behind it inert: Tab can't leave it
 * and screen readers only see the sheet. (Real Tab presses can't be simulated here.)
 */
export const ModalTrapsFocus: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Sunday League' }));
    const sheet = within(document.body).getByRole('dialog');
    await expect(sheet.matches(':modal')).toBe(true);
    await expect(sheet).toHaveFocus();
  },
};

/** A tap on the dimmed page closes it; choosing a row closes it too. */
export const TapOutsideCloses: Story = {
  play: async ({ args, canvas }) => {
    const trigger = canvas.getByRole('button', { name: 'Sunday League' });
    await userEvent.click(trigger);
    // Top-left corner of the viewport: the backdrop, well above the sheet.
    const sheet = within(document.body).getByRole('dialog');
    await userEvent.pointer({ keys: '[MouseLeft]', target: sheet, coords: { x: 5, y: 5 } });
    await waitFor(() => expect(dialog()).toBeNull());
    await expect(trigger).toHaveFocus();

    await userEvent.click(trigger);
    await userEvent.click(within(document.body).getByRole('button', { name: 'Office Picks' }));
    await expect(args.onChoose).toHaveBeenCalledWith('Office Picks');
    await waitFor(() => expect(dialog()).toBeNull());
  },
};

/** Desktop: the same switcher drops down under its button instead of rising from the bottom. */
export const PoolSwitcherDesktop: Story = {
  args: { anchored: true, initiallyOpen: true, hideTitleWhenAnchored: true },
  globals: { viewport: { value: 'desktop' } },
};

export const PoolSwitcherOpen: Story = {
  args: { initiallyOpen: true },
};

/** Member ⋮ menu: actions as buttons, the destructive one in red. */
export const MemberActions: Story = {
  args: {
    initiallyOpen: true,
    title: 'Kaveh',
    subtitle: 'Player since August',
    trigger: 'Kaveh options',
    render: (close) => (
      <>
        <SheetItem onClick={close('co-admin')}>Make co-admin</SheetItem>
        <SheetItem kind="danger" onClick={close('remove')}>
          Remove from league
        </SheetItem>
      </>
    ),
  },
};

/** Admin ⋮ on a finished match (Penpot overlay / options-sheet): options with explanations. */
export const MatchOptions: Story = {
  args: {
    initiallyOpen: true,
    variant: 'options',
    title: 'Brentford v Newcastle',
    subtitle: 'Full time · data feed says 1–1',
    trigger: 'Match options',
    render: (close) => (
      <>
        <OptionItem
          label="Correct score"
          description="Change the score the data feed gave"
          onClick={close('correct')}
        />
        <OptionItem
          label="Mark postponed"
          description="Picks stay locked and count when it is played"
          onClick={close('postpone')}
        />
        <OptionItem
          kind="danger"
          label="Void match"
          description="Nobody gets a point for it. You will be asked to confirm."
          onClick={close('void')}
        />
      </>
    ),
  },
  play: async () => {
    const sheet = within(document.body).getByRole('dialog', { name: 'Brentford v Newcastle' });
    await expect(sheet).toHaveAccessibleDescription('Full time · data feed says 1–1');
    await expect(within(sheet).getAllByRole('button')).toHaveLength(3);
  },
};

/** Desktop options: anchored to the ⋮ button. */
export const MatchOptionsDesktop: Story = {
  args: { ...MatchOptions.args, anchored: true },
  globals: { viewport: { value: 'desktop' } },
};

/**
 * A ⋮ button in the bottom right corner of the window: the dropdown opens above it and to the
 * left, so all of it shows (#681).
 */
export const DropdownInCorner: Story = {
  args: { ...MemberActions.args, anchored: true },
  globals: { viewport: { value: 'desktop' } },
  decorators: [
    (Story) => (
      <div
        style={{
          position: 'fixed',
          insetBlockEnd: 'var(--space-16)',
          insetInlineEnd: 'var(--space-16)',
        }}
      >
        <Story />
      </div>
    ),
  ],
  play: async () => {
    const sheet = within(document.body).getByRole('dialog', { name: 'Kaveh' });
    const trigger = within(document.body).getByText('Kaveh options');
    await waitFor(async () => {
      const box = sheet.getBoundingClientRect();
      await expect(box.left).toBeGreaterThanOrEqual(0);
      await expect(box.top).toBeGreaterThanOrEqual(0);
      await expect(box.right).toBeLessThanOrEqual(window.innerWidth);
      await expect(box.bottom).toBeLessThanOrEqual(trigger.getBoundingClientRect().top);
    });
  },
};

/** Desktop, not tied to one button: a dialog in the middle of the screen. */
export const CentredDesktop: Story = {
  args: {
    initiallyOpen: true,
    centred: true,
    title: 'Fulham 0 – 2 Brentford',
    subtitle: 'Full time · 12 picks',
    trigger: 'Fulham v Brentford',
  },
  globals: { viewport: { value: 'desktop' } },
  play: async () => {
    const sheet = within(document.body).getByRole('dialog', { name: 'Fulham 0 – 2 Brentford' });
    const box = sheet.getBoundingClientRect();
    // Centred, not a full-width sheet on the bottom edge.
    await expect(box.left).toBeGreaterThan(0);
    await expect(Math.abs(box.left - (window.innerWidth - box.right))).toBeLessThan(2);
    await expect(box.bottom).toBeLessThan(window.innerHeight);
  },
};

/** Desktop, with a form inside: wider, with a cross to close it (#708). */
export const MediumWithCloseDesktop: Story = {
  args: {
    initiallyOpen: true,
    size: 'medium',
    closeButton: true,
    title: 'Invite players',
    trigger: 'Add players',
    render: () => <p>Anyone with the link can ask to join.</p>,
  },
  globals: { viewport: { value: 'desktop' } },
  play: async () => {
    const sheet = within(document.body).getByRole('dialog', { name: 'Invite players' });
    await userEvent.click(within(sheet).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(dialog()).toBeNull());
  },
};

/** Desktop, the widest dialog: room for two columns. */
export const LargeDesktop: Story = {
  args: { ...MediumWithCloseDesktop.args, size: 'large', title: 'You and Ali' },
  globals: { viewport: { value: 'desktop' } },
};

const weeks = Array.from({ length: 38 }, (_, index) => `Matchweek ${String(38 - index)}`);

/**
 * A long list opens on the current choice, not at the top (#546): Matchweek 16 of 38, latest
 * first, is in view.
 */
export const OpensOnCurrent: Story = {
  args: {
    title: 'Pick a matchweek',
    trigger: 'Matchweek 16',
    render: (close) => (
      <>
        {weeks.map((week) => (
          <SheetItem key={week} current={week === 'Matchweek 16'} onClick={close(week)}>
            {week}
          </SheetItem>
        ))}
      </>
    ),
  },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Matchweek 16' }));
    const sheet = within(document.body).getByRole('dialog', { name: 'Pick a matchweek' });
    const current = within(sheet).getByRole('button', { name: 'Matchweek 16' });
    await waitFor(async () => {
      const box = sheet.getBoundingClientRect();
      const row = current.getBoundingClientRect();
      await expect(sheet.scrollTop).toBeGreaterThan(0);
      await expect(row.top).toBeGreaterThanOrEqual(box.top);
      await expect(row.bottom).toBeLessThanOrEqual(box.bottom);
    });
  },
};

/** 320px, long names and many pools: rows wrap, the list scrolls inside the sheet. */
export const Stress: Story = {
  args: {
    initiallyOpen: true,
    title: 'Your leagues, including the ones you have left this season',
    render: (close) => (
      <>
        {[
          'The Thursday Night Five-a-Side Prophets',
          'دوری یکشنبه‌ها',
          ...Array.from({ length: 12 }, (_, index) => `League ${String(index + 1)}`),
        ].map((pool, index) => (
          <SheetItem key={pool} current={index === 0} onClick={close(pool)}>
            {pool}
          </SheetItem>
        ))}
      </>
    ),
  },
  globals: { viewport: { value: 'narrow' } },
};
