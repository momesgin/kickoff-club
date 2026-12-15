import { expect, fn, userEvent } from 'storybook/test';

import { adminTabs } from '../shared/nav-fixtures.ts';
import { AppHeader, headerBandClassName } from './AppHeader.tsx';

import type { PoolHeaderProps } from './AppHeader.tsx';
import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Nav/AppHeader',
  component: AppHeader,
  parameters: { layout: 'fullscreen' },
  args: {
    poolName: 'Sunday League',
    poolLogo: { fallback: 'premier-league' },
    tabs: adminTabs,
    active: 'picks',
    user: { name: 'Mo', href: '#profile' },
    onPoolClick: fn(),
    homeHref: '#pools',
  },
  globals: { viewport: { value: 'phone' } },
} satisfies Meta<PoolHeaderProps>;

export default meta;
type Story = StoryObj<PoolHeaderProps>;

/** Wide screens: every header is 64 tall with 24 at the sides, so the logo doesn't jump. */
const wideSize = async (canvasElement: HTMLElement) => {
  const header = canvasElement.querySelector('header');
  await expect(header).not.toBeNull();
  if (!header) return;
  await expect(header.getBoundingClientRect().height).toBe(64);
  await expect(getComputedStyle(header).paddingLeft).toBe('24px');
};

/** Phone: logo, pool switcher and avatar. The tabs move to the bottom nav. */
export const Phone: Story = {
  play: async ({ args, canvas }) => {
    await expect(canvas.queryByRole('navigation')).toBeNull();
    await userEvent.click(canvas.getByRole('button', { name: 'Sunday League, switch pool' }));
    await expect(args.onPoolClick).toHaveBeenCalledOnce();
  },
};

/** Desktop: wordmark, pool button and the main tabs with a lime underline on the current one. */
export const Desktop: Story = {
  globals: { viewport: { value: 'desktop' } },
  play: async ({ canvas, canvasElement }) => {
    await wideSize(canvasElement);
    const nav = canvas.getByRole('navigation', { name: 'Main' });
    await expect(nav).toBeVisible();
    await expect(canvas.getByRole('link', { name: 'My picks' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  },
};

/** An uploaded pool logo in place of the default trophy. */
export const UploadedPoolLogo: Story = {
  args: { poolLogo: { fallback: 'plain', src: 'https://placehold.co/48x48/png' } },
};

/** Player without admin rights: no Manage tab. */
export const DesktopPlayer: Story = {
  args: { tabs: adminTabs.slice(0, 3), active: 'table' },
  globals: { viewport: { value: 'desktop' } },
};

/** On the profile page no tab is current; the avatar gets a white ring instead. */
export const DesktopProfile: Story = {
  args: { active: 'profile' },
  globals: { viewport: { value: 'desktop' } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('link', { name: 'Your profile' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  },
};

/** Pool switcher open: screen readers hear "expanded". */
export const PoolMenuOpen: Story = {
  args: { poolMenuOpen: true },
};

/** Landing, sign-in and a player with no pool yet: logo and wordmark only. */
export const Home: Story = {
  render: ({ user }) => <AppHeader variant="home" user={user} />,
};

export const SignedOut: Story = {
  render: () => <AppHeader variant="home" />,
};

/** A sub-page on a phone: back link and title. */
export const Back: Story = {
  render: () => (
    <AppHeader variant="back" title="Profile" backHref="#picks" backLabel="Back to My picks" />
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('heading', { level: 1, name: 'Profile' })).toBeVisible();
    await expect(canvas.getByRole('link', { name: 'Back to My picks' })).toBeVisible();
  },
};

/** Your pools on a wide screen: the same size as the pool header. */
export const HomeDesktop: Story = {
  globals: { viewport: { value: 'desktop' } },
  render: ({ user }) => <AppHeader variant="home" user={user} homeHref="#pools" />,
  play: async ({ canvasElement }) => {
    await wideSize(canvasElement);
  },
};

/** A sub-page on a wide screen, such as Invite players: the same size as the pool header. */
export const BackDesktop: Story = {
  globals: { viewport: { value: 'desktop' } },
  render: () => (
    <AppHeader
      variant="back"
      title="Invite players"
      backHref="#members"
      backLabel="Back to Members"
    />
  ),
  play: async ({ canvasElement }) => {
    await wideSize(canvasElement);
  },
};

/** A dark band under the header: the band ends the block with the lime edge, not the header. */
export const WithBand: Story = {
  render: (args) => (
    <>
      <AppHeader {...args} bandBelow="always" />
      <div
        className={headerBandClassName()}
        style={{
          padding: 'var(--space-16)',
          color: 'var(--color-text-on-header)',
          background: 'var(--color-bg-header-start)',
          font: 'var(--text-title)',
        }}
      >
        Matchweek 16
      </div>
    </>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Matchweek 16')).toBeVisible();
  },
};

/** A band whose content already ends in lime, like the steps on Create a pool: corners, no edge. */
export const WithBandNoEdge: Story = {
  render: (args) => (
    <>
      <AppHeader {...args} bandBelow="always" />
      <div
        className={headerBandClassName('always', { edge: false })}
        style={{
          padding: 'var(--space-16)',
          color: 'var(--color-text-on-header)',
          background: 'var(--color-bg-header-start)',
          font: 'var(--text-body)',
        }}
      >
        Step 1 of 3 · Competition
      </div>
    </>
  ),
  play: async ({ canvas }) => {
    const band = getComputedStyle(canvas.getByText('Step 1 of 3 · Competition'));
    await expect(band.borderBottomWidth).toBe('0px');
    await expect(band.borderBottomLeftRadius).not.toBe('0px');
  },
};

/** A flow you leave rather than go back from: a close (X) in place of the arrow. */
export const Close: Story = {
  render: () => (
    <AppHeader
      variant="back"
      title="Create a pool"
      backHref="#pools"
      backLabel="Close, back to Your pools"
      backIcon="close"
    />
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('link', { name: 'Close, back to Your pools' })).toBeVisible();
  },
};

/** 40-character pool name at 320px: it truncates, the avatar keeps its place. */
export const Stress: Story = {
  args: { poolName: 'The Thursday Night Five-a-Side Prophets' },
  globals: { viewport: { value: 'narrow' } },
};

/** A right-to-left pool name keeps its own direction inside the left-to-right header. */
export const StressRightToLeft: Story = {
  args: { poolName: 'دوری یکشنبه‌ها' },
  globals: { viewport: { value: 'narrow' } },
};

/** A long sub-page title at 320px truncates. */
export const StressBack: Story = {
  globals: { viewport: { value: 'narrow' } },
  render: () => (
    <AppHeader
      variant="back"
      title="Notifications and email preferences for this pool"
      backHref="#"
    />
  ),
};

export const StressDesktop: Story = {
  args: { poolName: 'The Thursday Night Five-a-Side Prophets', user: { name: 'Mo', href: '#' } },
  globals: { viewport: { value: 'desktop' } },
};
