import { textStyles } from '@kickoff/tokens';

import styles from './Foundations.module.css';
import { cssVar } from './token-names.ts';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Foundations/Typography',
  parameters: {
    docs: {
      description: {
        component:
          'The eight text styles. Each is one CSS variable for the `font` shorthand, plus letter spacing and case.',
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const sample = 'Arsenal v Chelsea, kickoff 12:30';

export const TextStyles: Story = {
  render: () => (
    <ul className={styles.list}>
      {Object.entries(textStyles).map(([name, style]) => {
        const variable = cssVar('text', name);
        return (
          <li key={name} className={styles.card}>
            <p
              className={styles.sample}
              style={{
                font: `var(${variable})`,
                letterSpacing: `var(${variable}-letter-spacing)`,
                textTransform: `var(${variable}-text-transform)` as 'none',
              }}
            >
              {sample}
            </p>
            <code className={styles.meta}>
              {variable}: {style.fontSizePx}px / {style.lineHeight}, weight {style.fontWeight}
            </code>
          </li>
        );
      })}
    </ul>
  ),
};
