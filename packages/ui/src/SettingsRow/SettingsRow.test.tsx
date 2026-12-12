import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { SettingsRow } from './SettingsRow.tsx';

describe('SettingsRow', () => {
  it('switch: reports the new state', () => {
    const onChange = vi.fn();
    render(
      <SettingsRow
        control="switch"
        label="Pick receipt email"
        hint="A copy of your picks"
        checked={false}
        onChange={onChange}
      />,
    );
    fireEvent.click(screen.getByRole('switch', { name: /Pick receipt email/ }));
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('value: is a link that shows the current value', () => {
    render(<SettingsRow control="value" label="Time zone" value="Vancouver" href="/tz" />);
    const link = screen.getByRole('link', { name: /Time zone.*Vancouver/ });
    expect(link.getAttribute('href')).toBe('/tz');
  });

  it('choice: a radio group named by the label and hint', () => {
    const onChange = vi.fn();
    render(
      <SettingsRow
        control="choice"
        label="Deadline reminder"
        hint="Only if you haven't picked"
        options={[
          { value: 'off', label: 'Off' },
          { value: '1d', label: '1 day' },
        ]}
        value="off"
        onChange={onChange}
      />,
    );
    expect(
      screen.getByRole('group', { name: "Deadline reminder. Only if you haven't picked" }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: '1 day' }));
    expect(onChange).toHaveBeenCalledWith('1d');
  });

  it('none: just the text', () => {
    render(<SettingsRow label="Email" hint="Signed in with Google" />);
    expect(screen.getByText('Signed in with Google')).toBeTruthy();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('none: shows what leads the row, hidden from screen readers', () => {
    render(<SettingsRow label="Sunday League" leading={<span data-testid="logo" />} />);
    expect(screen.getByTestId('logo').closest('[aria-hidden="true"]')).toBeTruthy();
    expect(screen.getByText('Sunday League')).toBeTruthy();
  });
});
