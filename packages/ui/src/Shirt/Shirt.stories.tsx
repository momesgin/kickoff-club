import { expect } from 'storybook/test';

import { sampleLogo } from '../shared/sample-logos.ts';
import { Shirt } from './Shirt.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

/** Sample kit colours. In the app they come from the competition data. */
const kits = [
  ['Arsenal', '#ef0107'],
  ['Chelsea', '#034694'],
  ['Tottenham', '#ffffff'],
  ['Aston Villa', '#670e36'],
  ['Newcastle', '#241f20'],
  ['Wolves', '#fdb913'],
] as const;

const meta = {
  title: 'Atoms/Shirt',
  component: Shirt,
  args: { colour: '#ef0107', outline: 'auto' },
  argTypes: {
    colour: { control: 'color' },
    outline: { control: 'inline-radio', options: ['auto', true, false] },
  },
} satisfies Meta<typeof Shirt>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/**
 * Switch the theme: the white shirt is outlined in light, the claret and black ones in dark.
 * Each sits on a card, as in the app.
 */
export const Kits: Story = {
  render: () => (
    <ul
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: 'var(--space-8)',
        margin: 0,
        padding: 0,
        listStyle: 'none',
      }}
    >
      {kits.map(([team, colour]) => (
        <li
          key={team}
          style={{
            display: 'flex',
            gap: 'var(--space-8)',
            alignItems: 'center',
            padding: 'var(--space-8) var(--space-12)',
            borderRadius: 'var(--radius-md)',
            background: 'var(--color-bg-surface)',
          }}
        >
          <Shirt colour={colour} />
          {team}
        </li>
      ))}
    </ul>
  ),
};

export const WithLabel: Story = {
  args: { colour: '#034694', label: 'Chelsea' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('img', { name: 'Chelsea' })).toBeVisible();
  },
};

/**
 * A pool's admin can upload team logos (#211). A team with one shows it at the shirt's size; the
 * others keep their shirts. These crests are made up.
 */
export const WithLogo: Story = {
  render: () => (
    <div style={{ display: 'flex', gap: 'var(--space-12)', alignItems: 'center' }}>
      <Shirt colour="#ef0107" logo={sampleLogo('#ef0107', 'R')} label="Reds" />
      <Shirt colour="#034694" logo={sampleLogo('#034694', 'B')} label="Blues" />
      <Shirt colour="#670e36" label="Clarets" />
    </div>
  ),
  play: async ({ canvas }) => {
    const logo = canvas.getByRole('img', { name: 'Reds' });
    await expect(logo.tagName).toBe('IMG');
    await expect(canvas.getByRole('img', { name: 'Clarets' }).tagName.toLowerCase()).toBe('svg');
  },
};
