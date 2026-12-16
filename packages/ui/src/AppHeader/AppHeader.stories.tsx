import { expect } from 'storybook/test';

import { mainTabs } from '../shared/nav-fixtures.ts';
import { AppHeader, headerBandClassName } from './AppHeader.tsx';

import type { HomeHeaderProps } from './AppHeader.tsx';
import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Nav/AppHeader',
  component: AppHeader,
  parameters: { layout: 'fullscreen' },
  args: {
    tabs: mainTabs,
    active: 'picks',
    user: { name: 'Mo', href: '#profile' },
    homeHref: '#leagues',
  },
  globals: { viewport: { value: 'phone' } },
} satisfies Meta<HomeHeaderProps>;

export default meta;
type Story = StoryObj<HomeHeaderProps>;

/** Wide screens: every header is 64 tall with 24 at the sides, so the logo doesn't jump. */
const wideSize = async (canvasElement: HTMLElement) => {
  const header = canvasElement.querySelector('header');
  await expect(header).not.toBeNull();
  if (!header) return;
  await expect(header.getBoundingClientRect().height).toBe(64);
  await expect(getComputedStyle(header).paddingLeft).toBe('24px');
};

/** Phone: logo and avatar. The tabs move to the bottom nav. */
export const Phone: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('navigation')).toBeNull();
    await expect(canvas.queryByRole('button')).toBeNull();
  },
};

/** Desktop: wordmark and the main tabs with a lime underline on the current one. */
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

/** Inside a league: the Leagues tab is current. */
export const DesktopLeagues: Story = {
  args: { active: 'leagues' },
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

/** Landing, sign-in and a player with no league yet: logo and wordmark only. */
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

/** A wide screen with no tabs: the same size as the header with tabs. */
export const HomeDesktop: Story = {
  globals: { viewport: { value: 'desktop' } },
  render: ({ user }) => <AppHeader variant="home" user={user} homeHref="#leagues" />,
  play: async ({ canvasElement }) => {
    await wideSize(canvasElement);
  },
};

/** A sub-page on a wide screen, such as Invite players: the same size as the header with tabs. */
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
      title="Create a league"
      backHref="#leagues"
      backLabel="Close, back to Your leagues"
      backIcon="close"
    />
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('link', { name: 'Close, back to Your leagues' })).toBeVisible();
  },
};

/** 320px: the wordmark and avatar keep their places. */
export const Stress: Story = {
  globals: { viewport: { value: 'narrow' } },
};

/** A long sub-page title at 320px truncates. */
export const StressBack: Story = {
  globals: { viewport: { value: 'narrow' } },
  render: () => (
    <AppHeader
      variant="back"
      title="Notifications and email preferences for this league"
      backHref="#"
    />
  ),
};

/** Longer tab labels (another language) on a wide screen. */
export const StressDesktop: Story = {
  args: {
    tabs: [
      { id: 'picks', label: 'Mis pronósticos', href: '#' },
      { id: 'results', label: 'Resultados', href: '#' },
      { id: 'leagues', label: 'Competiciones', href: '#' },
    ],
    user: { name: 'Mo', href: '#' },
  },
  globals: { viewport: { value: 'desktop' } },
};
