import { expect } from 'storybook/test';

import a11y from '../shared/a11y.module.css';
import { Skeleton } from './Skeleton.tsx';

import type { Meta, StoryObj } from '@storybook/react-vite';

const meta = {
  title: 'Feedback/Skeleton',
  component: Skeleton,
  globals: { viewport: { value: 'phone' } },
} satisfies Meta<typeof Skeleton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Line: Story = { args: { width: '60%' } };
export const Circle: Story = { args: { kind: 'circle' } };
export const Block: Story = { args: { kind: 'block' } };

/**
 * A list loading: rows of shapes, the region marked busy, and one "Loading members" status
 * for screen readers instead of reading the shapes.
 */
export const LoadingList: Story = {
  render: () => (
    <section aria-busy="true" aria-labelledby="members-heading">
      <h2 id="members-heading" className={a11y.visuallyHidden}>
        Members
      </h2>
      <p role="status" className={a11y.visuallyHidden}>
        Loading members
      </p>
      {[70, 55, 80, 60].map((width) => (
        <div
          key={width}
          style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', padding: '0.75rem 1rem' }}
        >
          <Skeleton kind="circle" />
          <div style={{ display: 'grid', gap: '0.5rem', flex: 1 }}>
            <Skeleton width={`${String(width)}%`} />
            <Skeleton width="40%" />
          </div>
        </div>
      ))}
    </section>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent('Loading members');
  },
};
