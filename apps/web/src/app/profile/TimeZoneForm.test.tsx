import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TimeZoneForm } from './TimeZoneForm.tsx';

vi.mock('./actions.ts', () => ({ saveTimeZone: vi.fn() }));

afterEach(cleanup);

const zones = [
  { value: 'Europe/London', label: 'London' },
  { value: 'America/Toronto', label: 'Toronto' },
];

describe('TimeZoneForm', () => {
  it('Cancel puts the old zone back and closes the row (#279)', () => {
    const { container } = render(
      <details open>
        <summary>Time zone</summary>
        <TimeZoneForm current="Europe/London" timeZones={zones} />
      </details>,
    );
    const select = screen.getByLabelText<HTMLSelectElement>('Time zone');
    fireEvent.change(select, { target: { value: 'America/Toronto' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(select.value).toBe('Europe/London');
    expect(container.querySelector('details')?.open).toBe(false);
  });
});
