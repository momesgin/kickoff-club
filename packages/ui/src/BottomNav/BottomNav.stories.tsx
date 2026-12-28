import { expect } from 'storybook/test';

import { mainTabs } from '../shared/nav-fixtures.ts';
import { BottomNav } from './BottomNav.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Nav/BottomNav',
  component: BottomNav,
  parameters: { layout: 'fullscreen' },
  // The bar hides on wide screens, and a Docs page is wide. Show it there at phone width.
  decorators: [
    (Story) => (
      <div
        style={
          {
            '--bottom-nav-wide-display': 'block',
            maxWidth: '390px',
          } as React.CSSProperties
        }
      >
        <Story />
      </div>
    ),
  ],
  args: { items: mainTabs, active: 'picks' },
  globals: { viewport: { value: 'phone' } },
} satisfies Meta<typeof BottomNav>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Every player gets the same three tabs: My picks, Results and Leagues. */
export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('link', { name: 'My picks' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(canvas.getAllByRole('link')).toHaveLength(3);
  },
};

/** Inside a league, the Leagues tab is current. */
export const LeaguesCurrent: Story = {
  args: { active: 'leagues' },
};

/** A page that isn't a tab (Profile): nothing is current. */
export const NoneCurrent: Story = {
  args: { active: undefined },
};

/** 320px with longer labels (another language): labels truncate, tabs keep equal widths. */
export const Stress: Story = {
  args: {
    items: [
      { id: 'picks', label: 'Mis pronósticos', href: '#', icon: 'picks' },
      { id: 'results', label: 'Resultados', href: '#', icon: 'results' },
      { id: 'leagues', label: 'Competiciones', href: '#', icon: 'table' },
    ],
    active: 'leagues',
  },
  globals: { viewport: { value: 'narrow' } },
};

/** A page 25% taller than the box around it, which stands in for the part of it on screen. */
const pageInAShortBox = (contentHeight: string): Story => ({
  args: { active: 'leagues' },
  decorators: [
    (Story) => (
      <div data-testid="box" style={{ blockSize: '80dvh', overflowY: 'auto' }}>
        <div style={{ display: 'flex', flexDirection: 'column', minBlockSize: '100dvh' }}>
          <main style={{ flex: '1 0 auto', blockSize: contentHeight }}>Your leagues</main>
          <div style={{ position: 'sticky', insetBlockEnd: 0 }}>
            <Story />
          </div>
        </div>
      </div>
    ),
  ],
  play: async ({ canvas }) => {
    const box = canvas.getByTestId('box');
    const bar = canvas.getByRole('navigation');
    const gap = () =>
      Math.abs(box.getBoundingClientRect().bottom - bar.getBoundingClientRect().bottom);

    await expect(box.scrollHeight).toBeGreaterThan(box.clientHeight);
    await expect(gap()).toBeLessThan(1);
    box.scrollTop = box.scrollHeight;
    await expect(gap()).toBeLessThan(1);
  },
});

/**
 * An installed iPhone app can open with less of the page on screen than its full height. The bar
 * is at the foot of what shows, before and after a scroll, on a page with little on it.
 */
export const FootOfAShortPage: Story = pageInAShortBox('auto');

/** The same on a page much taller than the screen. */
export const FootOfATallPage: Story = pageInAShortBox('200dvh');
