import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DisconnectButton } from './DisconnectButton.tsx';

const actions = vi.hoisted(() => ({ disconnectMyApp: vi.fn() }));
vi.mock('../actions.ts', () => actions);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('DisconnectButton', () => {
  it('disconnects the app it names', async () => {
    render(<DisconnectButton clientId="client-1" name="Claude" />);

    fireEvent.click(screen.getByRole('button', { name: 'Disconnect Claude' }));

    await waitFor(() => {
      expect(actions.disconnectMyApp).toHaveBeenCalledOnce();
    });
    const form = actions.disconnectMyApp.mock.calls[0]?.[0] as FormData;
    expect(form.get('clientId')).toBe('client-1');
  });
});
