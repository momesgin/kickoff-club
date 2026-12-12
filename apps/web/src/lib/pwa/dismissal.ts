/** Where this device remembers that the player closed the install banner (#145). */
export const installDismissedKey = 'kickoff:install-banner-dismissed';

/** Closing the banner hides it for this long. */
export const DISMISS_FOR_MS = 30 * 24 * 60 * 60 * 1000;

/** Whether the player closed the banner on this device less than 30 days ago. */
export const isInstallDismissed = (storage: Pick<Storage, 'getItem'>, now: number): boolean => {
  let raw: string | null;
  try {
    raw = storage.getItem(installDismissedKey);
  } catch {
    // Storage blocked: the banner shows, and closing it hides it until the page reloads.
    return false;
  }
  const closedAt = Number(raw);
  return raw !== null && Number.isFinite(closedAt) && now - closedAt < DISMISS_FOR_MS;
};

export const saveInstallDismissal = (storage: Pick<Storage, 'setItem'>, now: number): void => {
  try {
    storage.setItem(installDismissedKey, String(now));
  } catch {
    // Storage blocked or full: nothing to keep.
  }
};
