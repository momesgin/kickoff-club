// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { setTheme } from './actions.ts';

const store = { set: vi.fn(), delete: vi.fn() };
vi.mock('next/headers', () => ({ cookies: () => Promise.resolve(store) }));

const submit = (theme: string) => {
  const form = new FormData();
  form.set('theme', theme);
  return setTheme(form);
};

describe('setTheme', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('remembers the choice for a year in an HTTP-only cookie', async () => {
    await submit('dark');
    expect(store.set).toHaveBeenCalledWith(
      'theme',
      'dark',
      expect.objectContaining({ maxAge: 31_536_000, httpOnly: true, sameSite: 'lax' }),
    );
  });

  it('saves system too, so it is not replaced by the dark default', async () => {
    await submit('system');
    expect(store.set).toHaveBeenCalledWith('theme', 'system', expect.anything());
    expect(store.delete).not.toHaveBeenCalled();
  });

  it('ignores anything else', async () => {
    await submit('<script>');
    expect(store.set).not.toHaveBeenCalled();
    expect(store.delete).not.toHaveBeenCalled();
  });
});
