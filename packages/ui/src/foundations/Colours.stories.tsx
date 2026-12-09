import { light } from '@kickoff/tokens';
import { expect } from 'storybook/test';

import styles from './Foundations.module.css';
import { cssVar } from './token-names.ts';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Foundations/Colours',
  parameters: {
    docs: {
      description: {
        component:
          'Semantic colours. Components use these, never the raw palette. Switch the theme in the toolbar to see the dark values.',
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const names = Object.keys(light) as (keyof typeof light)[];

export const Semantic: Story = {
  render: () => (
    <ul className={styles.grid}>
      {names.map((name) => (
        <li key={name} className={styles.card}>
          <div className={styles.swatch} style={{ background: `var(${cssVar('color', name)})` }} />
          <span className={styles.name}>{name}</span>
          <code className={styles.meta}>{cssVar('color', name)}</code>
        </li>
      ))}
    </ul>
  ),
  play: async ({ canvas }) => {
    // Every semantic token from tokens.json gets a swatch.
    await expect(canvas.getAllByRole('listitem')).toHaveLength(names.length);
  },
};
