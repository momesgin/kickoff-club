import { radius, space } from '@kickoff/tokens';

import styles from './Foundations.module.css';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Foundations/Spacing',
  parameters: {
    docs: {
      description: {
        component:
          'Spacing steps for padding and gaps, and corner radii. Values are in px at the default text size; CSS uses rem so they scale with it.',
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Space: Story = {
  render: () => (
    <ul className={styles.list}>
      {Object.keys(space).map((name) => (
        <li key={name} className={styles.row}>
          <code className={styles.meta}>--space-{name}</code>
          <div className={styles.bar} style={{ width: `var(--space-${name})` }} />
        </li>
      ))}
    </ul>
  ),
};

export const Radius: Story = {
  render: () => (
    <ul className={styles.grid}>
      {Object.entries(radius).map(([name, px]) => (
        <li key={name} className={styles.card}>
          <div className={styles.swatch} style={{ borderRadius: `var(--radius-${name})` }} />
          <code className={styles.meta}>
            --radius-{name} ({px}px)
          </code>
        </li>
      ))}
    </ul>
  ),
};
