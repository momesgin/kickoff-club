/**
 * Chrome's `beforeinstallprompt` event (#145). It lets a page show its own Install button, and it
 * isn't in TypeScript's DOM types. Safari and Firefox never fire it.
 */
export interface BeforeInstallPromptEvent extends Event {
  readonly prompt: () => Promise<void>;
  readonly userChoice: Promise<{ readonly outcome: 'accepted' | 'dismissed' }>;
}

export type InstallOutcome = 'accepted' | 'dismissed' | 'unavailable';

let deferred: BeforeInstallPromptEvent | null = null;
let installedNow = false;
const listeners = new Set<() => void>();

const notify = () => {
  for (const listener of listeners) listener();
};

/**
 * Keeps Chrome's install event for later, so the banner can offer it once the player has sealed
 * their picks. Chrome fires the event once per page load, often before that page shows the
 * banner, so this listens from the root layout. Returns the cleanup.
 */
export const listenForInstallPrompt = (target: EventTarget = window): (() => void) => {
  const onPrompt = (event: Event) => {
    // Stops Chrome's own mini-infobar on Android: the banner asks at a better moment.
    event.preventDefault();
    deferred = event as BeforeInstallPromptEvent;
    notify();
  };
  const onInstalled = () => {
    deferred = null;
    installedNow = true;
    notify();
  };
  target.addEventListener('beforeinstallprompt', onPrompt);
  target.addEventListener('appinstalled', onInstalled);
  return () => {
    target.removeEventListener('beforeinstallprompt', onPrompt);
    target.removeEventListener('appinstalled', onInstalled);
  };
};

export const subscribeInstallPrompt = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** Whether Chrome gave us an install event that hasn't been used yet. */
export const canPromptInstall = (): boolean => deferred !== null;

/** Whether the app was installed from this page since it loaded. */
export const wasInstalledNow = (): boolean => installedNow;

/** Opens Chrome's install dialog and says what the player chose. The event works only once. */
export const promptInstall = async (): Promise<InstallOutcome> => {
  const event = deferred;
  if (!event) return 'unavailable';
  deferred = null;
  notify();
  await event.prompt();
  return (await event.userChoice).outcome;
};

/** Forgets the stored event and the installed flag. Tests only. */
export const resetInstallPrompt = (): void => {
  deferred = null;
  installedNow = false;
  notify();
};
