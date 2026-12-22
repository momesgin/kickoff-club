import { beforeEach, describe, expect, it, vi } from 'vitest';

const { redirect, signOutCurrentUser } = vi.hoisted(() => ({
  redirect: vi.fn(),
  signOutCurrentUser: vi.fn(() => Promise.resolve()),
}));

vi.mock('next/navigation', () => ({ redirect }));
vi.mock('../lib/auth/server.ts', () => ({ signOutCurrentUser }));

const { signOut } = await import('./actions.ts');

beforeEach(() => {
  vi.clearAllMocks();
});

describe('signOut', () => {
  it('signs the player out and shows the landing page, not the sign-in form', async () => {
    await signOut();

    expect(signOutCurrentUser).toHaveBeenCalledOnce();
    expect(redirect).toHaveBeenCalledWith('/');
  });
});
