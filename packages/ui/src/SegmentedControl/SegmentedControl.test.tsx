import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { SegmentedControl } from './SegmentedControl.tsx';

const options = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const;

describe('SegmentedControl', () => {
  it('is a named group of radios', () => {
    render(<SegmentedControl legend="Theme" options={options} defaultValue="light" />);
    expect(screen.getByRole('group', { name: 'Theme' })).toBeTruthy();
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Light' }).checked).toBe(true);
  });

  it('reports the chosen value', () => {
    const onChange = vi.fn();
    render(
      <SegmentedControl
        legend="Theme"
        options={options}
        defaultValue="light"
        onChange={onChange}
      />,
    );
    fireEvent.click(screen.getByLabelText('Dark'));
    expect(onChange).toHaveBeenCalledWith('dark');
  });

  it('shows the controlled value', () => {
    const { rerender } = render(
      <SegmentedControl legend="Theme" options={options} value="system" onChange={vi.fn()} />,
    );
    rerender(<SegmentedControl legend="Theme" options={options} value="dark" onChange={vi.fn()} />);
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Dark' }).checked).toBe(true);
  });

  it('gives each group its own name so two groups never share a selection', () => {
    render(
      <>
        <SegmentedControl legend="A" options={options} />
        <SegmentedControl legend="B" options={options} />
      </>,
    );
    const names = new Set(screen.getAllByRole('radio').map((radio) => radio.getAttribute('name')));
    expect(names.size).toBe(2);
  });
});
