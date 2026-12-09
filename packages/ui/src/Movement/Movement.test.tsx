import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Movement } from './Movement.tsx';

const parts = (change: number) => {
  const { container } = render(<Movement change={change} />);
  const root = container.firstElementChild;
  return {
    shown: root?.querySelector('[aria-hidden="true"]')?.textContent,
    spoken: root?.lastElementChild?.textContent,
    className: root?.className ?? '',
  };
};

describe('Movement', () => {
  it('shows an up arrow and says it in words', () => {
    expect(parts(2)).toMatchObject({ shown: '▲2', spoken: 'up 2 places' });
    expect(parts(2).className).toMatch(/up/);
  });

  it('shows a down arrow, singular for one place', () => {
    expect(parts(-1)).toMatchObject({ shown: '▼1', spoken: 'down 1 place' });
  });

  it('shows a dash for no change', () => {
    expect(parts(0)).toMatchObject({ shown: '–', spoken: 'no change' });
  });
});
