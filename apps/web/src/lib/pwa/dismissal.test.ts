// @vitest-environment node
import { describe, expect, it } from 'vitest';

import {
  DISMISS_FOR_MS,
  installDismissedKey,
  isInstallDismissed,
  saveInstallDismissal,
} from './dismissal.ts';

const memory = () => {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => {
      items.set(key, value);
    },
  };
};

describe('install banner dismissal', () => {
  it('hides the banner for 30 days after a close', () => {
    const storage = memory();
    saveInstallDismissal(storage, 1_000);

    expect(isInstallDismissed(storage, 1_000 + DISMISS_FOR_MS - 1)).toBe(true);
    expect(isInstallDismissed(storage, 1_000 + DISMISS_FOR_MS)).toBe(false);
  });

  it('shows the banner when nothing or nonsense is stored', () => {
    const storage = memory();
    expect(isInstallDismissed(storage, 1_000)).toBe(false);
    storage.setItem(installDismissedKey, 'soon');
    expect(isInstallDismissed(storage, 1_000)).toBe(false);
  });

  it('shows the banner when storage is blocked', () => {
    const blocked = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    expect(() => {
      saveInstallDismissal(blocked, 1_000);
    }).not.toThrow();
    expect(isInstallDismissed(blocked, 1_000)).toBe(false);
  });
});
