import { expect } from 'storybook/test';

import { SubTabs } from './SubTabs.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

const manageTabs = [
  { id: 'matchweek', label: 'Matchweek', href: '#matchweek' },
  { id: 'members', label: 'Members', href: '#members' },
  { id: 'settings', label: 'Settings', href: '#settings' },
];

const meta = {
  title: 'Nav/SubTabs',
  component: SubTabs,
  parameters: { layout: 'padded' },
  args: { label: 'Manage', items: manageTabs, active: 'matchweek' },
  globals: { viewport: { value: 'phone' } },
} satisfies Meta<typeof SubTabs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Manage: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('navigation', { name: 'Manage' })).toBeVisible();
    await expect(canvas.getByRole('link', { name: 'Matchweek' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  },
};

export const Members: Story = {
  args: { active: 'members' },
};

/** 320px with longer labels: each label wraps inside its segment. */
export const Stress: Story = {
  args: {
    items: [
      { id: 'matchweek', label: 'Jornada actual', href: '#' },
      { id: 'members', label: 'Participantes', href: '#' },
      { id: 'settings', label: 'Configuración', href: '#' },
    ],
    active: 'settings',
  },
  globals: { viewport: { value: 'narrow' } },
};
