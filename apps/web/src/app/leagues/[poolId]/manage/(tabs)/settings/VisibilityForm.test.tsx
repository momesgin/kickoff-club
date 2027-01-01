import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { VisibilityForm } from './VisibilityForm.tsx';

afterEach(cleanup);

describe('VisibilityForm', () => {
  it('starts on the current choice and warns before a league goes public (#531)', () => {
    render(<VisibilityForm action={vi.fn()} current="private" />);
    expect(screen.getByRole('radio', { name: /joins at once/u })).toHaveProperty('checked', true);
    expect(screen.queryByText(/People you don’t know/u)).toBeNull();

    fireEvent.click(screen.getByRole('radio', { name: /^Public/u }));

    expect(screen.getByText(/People you don’t know will see/u)).toBeTruthy();
  });

  it('says players already in stay in when a public league turns private', () => {
    render(<VisibilityForm action={vi.fn()} current="public" />);
    fireEvent.click(screen.getByRole('radio', { name: /joins at once/u }));
    expect(screen.getByText(/Players already in stay in/u)).toBeTruthy();
  });

  it('lets the admin approve each player, and says who still waits once that is off (#713)', () => {
    render(<VisibilityForm action={vi.fn()} current="approval" />);
    expect(screen.getByRole('radio', { name: /Private, you approve/u })).toHaveProperty(
      'checked',
      true,
    );
    expect(screen.queryByText(/Anyone already waiting/u)).toBeNull();

    fireEvent.click(screen.getByRole('radio', { name: /joins at once/u }));

    expect(screen.getByText(/Anyone already waiting still needs your answer/u)).toBeTruthy();
  });
});
