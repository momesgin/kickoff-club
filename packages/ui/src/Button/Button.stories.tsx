import { expect, fn, userEvent } from 'storybook/test';

import { iconNames } from '../Icon/icons.ts';
import { Button } from './Button.tsx';

import type { ButtonKind } from './Button.tsx';
import type { Meta, StoryObj } from '@storybook/react-vite';

const kinds: ButtonKind[] = ['primary', 'secondary', 'outline', 'outline-on-dark', 'neutral'];

const meta = {
  title: 'Atoms/Button',
  component: Button,
  args: { children: 'Create a league', kind: 'primary', onClick: fn() },
  argTypes: {
    kind: { control: 'select', options: kinds },
    iconStart: { control: 'select', options: [undefined, ...iconNames] },
    iconEnd: { control: 'select', options: [undefined, ...iconNames] },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Primary: Story = {
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Create a league' }));
    await expect(args.onClick).toHaveBeenCalledOnce();
  },
};

export const Secondary: Story = { args: { kind: 'secondary' } };

export const Outline: Story = { args: { kind: 'outline' } };

/** For the dark header, where the plain outline would vanish in the light theme. */
export const OutlineOnDark: Story = {
  args: { kind: 'outline-on-dark', children: 'Invite players' },
  decorators: [
    (Story) => (
      <div
        style={{
          display: 'inline-block',
          padding: 'var(--space-16)',
          borderRadius: 'var(--radius-lg)',
          background: 'var(--color-bg-header-start)',
        }}
      >
        <Story />
      </div>
    ),
  ],
};

export const Neutral: Story = { args: { kind: 'neutral', children: 'Skip for now' } };

export const WithIcons: Story = {
  args: { iconStart: 'plus', children: 'Add a match' },
  render: (args) => (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-12)' }}>
      <Button {...args} />
      <Button {...args} kind="outline" iconStart={undefined} iconEnd="arrow-right">
        Next
      </Button>
    </div>
  ),
};

export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ args, canvas }) => {
    const button = canvas.getByRole('button');
    await expect(button).toBeDisabled();
    await userEvent.click(button, { pointerEventsCheck: 0 });
    await expect(args.onClick).not.toHaveBeenCalled();
  },
};

export const Loading: Story = {
  args: { loading: true, children: 'Saving picks' },
  play: async ({ args, canvas }) => {
    const button = canvas.getByRole('button', { name: 'Saving picks' });
    // Still focusable, so keyboard and screen reader users keep their place.
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await expect(button).toHaveAttribute('aria-busy', 'true');
    await userEvent.keyboard('{Enter}');
    await expect(args.onClick).not.toHaveBeenCalled();
  },
};

/** With `href` it is a link that looks like a button. */
export const AsLink: Story = {
  args: {
    href: '#leagues',
    kind: 'outline',
    children: 'See all leagues',
    iconEnd: 'chevron-right',
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('link', { name: 'See all leagues' })).toHaveAttribute(
      'href',
      '#leagues',
    );
  },
};

export const AllKinds: Story = {
  render: (args) => (
    <div style={{ display: 'grid', gap: 'var(--space-12)', justifyItems: 'start' }}>
      {kinds
        .filter((kind) => kind !== 'outline-on-dark')
        .map((kind) => (
          <div key={kind} style={{ display: 'flex', gap: 'var(--space-12)' }}>
            <Button {...args} kind={kind}>
              {kind}
            </Button>
            <Button {...args} kind={kind} disabled>
              Disabled
            </Button>
            <Button {...args} kind={kind} loading>
              Loading
            </Button>
          </div>
        ))}
    </div>
  ),
};

/** A long label wraps instead of overflowing, and full width fills a 320px screen. */
export const Stress: Story = {
  args: {
    fullWidth: true,
    iconStart: 'check',
    children: 'Submit all ten picks for matchweek 14 before the first kickoff on Saturday',
  },
  globals: { viewport: { value: 'narrow' } },
  play: async ({ canvas, canvasElement }) => {
    const button = canvas.getByRole('button');
    const page = canvasElement.ownerDocument.documentElement;
    await expect(button.scrollWidth).toBeLessThanOrEqual(button.clientWidth);
    await expect(page.scrollWidth).toBeLessThanOrEqual(page.clientWidth);
  },
};
