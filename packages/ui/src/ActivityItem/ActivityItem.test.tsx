import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ActivityItem } from './ActivityItem.tsx';

describe('ActivityItem', () => {
  it('gives machines the exact time and people a friendly one', () => {
    render(
      <ActivityItem sentence="Sara joined" time="Today, 09:12" dateTime="2026-12-09T09:12Z" />,
    );
    expect(screen.getByText('Sara joined')).toBeTruthy();
    expect(screen.getByText('Today, 09:12').getAttribute('datetime')).toBe('2026-12-09T09:12Z');
  });
});
