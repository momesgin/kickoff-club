import { expect } from 'storybook/test';

import { Icon } from './Icon.tsx';
import { iconNames } from './icons.ts';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Atoms/Icon',
  component: Icon,
  args: { name: 'check', size: 'md' },
  argTypes: {
    name: { control: 'select', options: iconNames },
    size: { control: 'inline-radio', options: ['sm', 'md'] },
  },
} satisfies Meta<typeof Icon>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** A meaningful icon on its own gets a label, so screen readers announce it. */
export const WithLabel: Story = {
  args: { name: 'lock', label: 'Locked' },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('img', { name: 'Locked' })).toBeVisible();
  },
};

/** Every icon in the library, at both sizes. */
export const AllIcons: Story = {
  render: () => (
    <ul
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(7rem, 1fr))',
        gap: 'var(--space-16)',
        margin: 0,
        padding: 0,
        listStyle: 'none',
      }}
    >
      {iconNames.map((name) => (
        <li key={name} style={{ display: 'grid', justifyItems: 'center', gap: 'var(--space-8)' }}>
          <span style={{ display: 'flex', gap: 'var(--space-8)', alignItems: 'center' }}>
            <Icon name={name} />
            <Icon name={name} size="sm" />
          </span>
          <code style={{ font: 'var(--text-small)' }}>{name}</code>
        </li>
      ))}
    </ul>
  ),
};

/** Icons follow the text colour, including inside coloured text and at a larger text size. */
export const InheritsColourAndScale: Story = {
  render: () => (
    <p
      style={{
        display: 'flex',
        gap: 'var(--space-8)',
        alignItems: 'center',
        margin: 0,
        color: 'var(--color-status-danger-text)',
        fontSize: '200%',
      }}
    >
      <Icon name="info" />
      Deadline passed
    </p>
  ),
};
