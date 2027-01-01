import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import styles from './table.module.css';
import { TableNote } from './TableNote.tsx';

afterEach(cleanup);

describe('TableNote', () => {
  it('hides the Last 5 sentence on phones, where the table has no such column', () => {
    const { container } = render(<TableNote scoreLeague />);
    const lastFive = screen.getByText(/Last 5/);
    expect(styles.wideOnly).toBeTruthy();
    expect(lastFive.className).toBe(styles.wideOnly);
    lastFive.remove();
    expect(container.textContent).toMatch(/^Ties share the place\. Exact counts .* Result counts/);
  });

  it('explains Exact and Result only in a score league', () => {
    const { container } = render(<TableNote scoreLeague={false} />);
    expect(container.textContent).toBe(
      'Last 5 shows each player’s points in their last five rounds. Ties share the place.',
    );
  });

  it('hides the Exact and Result sentence from 68.75rem, where the table has no such columns', () => {
    render(<TableNote scoreLeague />);
    expect(styles.untilSide).toBeTruthy();
    expect(screen.getByText(/Exact counts/).className).toBe(styles.untilSide);
  });
});
