import { expect } from 'storybook/test';

import { adminTabs, playerTabs } from '../shared/nav-fixtures.ts';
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
  args: { items: adminTabs, active: 'picks' },
  globals: { viewport: { value: 'phone' } },
} satisfies Meta<typeof BottomNav>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Admins and co-admins get the Manage tab. */
export const Admin: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('link', { name: 'My picks' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(canvas.getAllByRole('link')).toHaveLength(4);
  },
};

/** Players see three tabs. */
export const Player: Story = {
  args: { items: playerTabs, active: 'results' },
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
      { id: 'table', label: 'Clasificación', href: '#', icon: 'table' },
      { id: 'manage', label: 'Administrar', href: '#', icon: 'manage' },
    ],
    active: 'table',
  },
  globals: { viewport: { value: 'narrow' } },
};
