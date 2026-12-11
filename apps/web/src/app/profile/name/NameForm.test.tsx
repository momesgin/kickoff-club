import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { NameForm } from './NameForm.tsx';

vi.mock('../actions.ts', () => ({ saveName: vi.fn() }));

afterEach(cleanup);

describe('NameForm', () => {
  // Browsers only offer a saved value when the field says what it holds (#159).
  it('lets the browser offer the first name', () => {
    render(<NameForm current="Sam" />);

    const field = screen.getByLabelText('Display name');
    expect(field.getAttribute('name')).toBe('name');
    expect(field.getAttribute('autocomplete')).toBe('given-name');
  });
});
