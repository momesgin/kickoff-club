import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { FilterChips } from './FilterChips.tsx';

const options = [
  { value: 'all', label: 'All' },
  { value: 'private', label: 'Private' },
  { value: 'public', label: 'Public' },
] as const;

describe('FilterChips', () => {
  it('is a named group of radios with the chosen one checked', () => {
    render(<FilterChips legend="Show leagues" options={options} defaultValue="all" />);
    expect(screen.getByRole('group', { name: 'Show leagues' })).toBeTruthy();
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'All' }).checked).toBe(true);
  });

  it('reports the chosen value', () => {
    const onChange = vi.fn();
    render(
      <FilterChips
        legend="Show leagues"
        options={options}
        defaultValue="all"
        onChange={onChange}
      />,
    );
    fireEvent.click(screen.getByLabelText('Public'));
    expect(onChange).toHaveBeenCalledWith('public');
  });

  it('sends its value with a form', () => {
    render(
      <form aria-label="Search">
        <FilterChips legend="Show leagues" name="show" options={options} defaultValue="private" />
      </form>,
    );
    const form = screen.getByRole<HTMLFormElement>('form', { name: 'Search' });
    expect(new FormData(form).get('show')).toBe('private');
  });
});
