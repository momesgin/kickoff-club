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
    // Only the current tab's icon is lime; its label keeps the text colour (#521).
    const current = canvas.getByRole('link', { name: 'My picks' });
    const icon = current.querySelector('svg');
    await expect(icon && getComputedStyle(icon).color).toBe('rgb(200, 255, 0)');
    await expect(getComputedStyle(current).color).not.toBe('rgb(200, 255, 0)');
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
