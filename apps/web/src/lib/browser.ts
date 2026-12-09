import { useSyncExternalStore } from 'react';

const noSubscription = () => () => undefined;

/**
 * Reads a value that only exists in the browser (time zone, session storage, the URL fragment)
 * without a hydration mismatch: the server render and the first client render use `serverValue`,
 * then React re-renders with the browser's value.
 */
export const useBrowserValue = <T>(read: () => T, serverValue: T): T =>
  useSyncExternalStore(noSubscription, read, () => serverValue);
