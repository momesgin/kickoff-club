/**
 * The Profile page's back button goes to the last page the player saw outside Profile (#548).
 * The root layout remembers that page in sessionStorage, so it lasts for the tab and no longer.
 */
const storageKey = 'kickoff.returnPath';

const isProfilePath = (pathname: string): boolean =>
  pathname === '/profile' || pathname.startsWith('/profile/');

/** Opened from Profile, with a back link of their own (#643). */
const LEGAL_PATHS: ReadonlySet<string> = new Set(['/privacy', '/terms']);

/**
 * A page of this app to go back to: a path on this site (never `//other-site` or `/\other-site`,
 * which browsers read as another host) outside the profile pages, the policy and the terms.
 */
export const isReturnPath = (path: string): boolean => {
  if (!path.startsWith('/') || path.startsWith('//') || path.startsWith('/\\')) return false;
  const pathname = path.split(/[?#]/u, 1)[0] ?? path;
  return !isProfilePath(pathname) && !LEGAL_PATHS.has(pathname);
};

/** Remembers `path` unless it's a profile page. Storage can be off (some private modes). */
export const rememberReturnPath = (storage: Storage, path: string): void => {
  if (!isReturnPath(path)) return;
  try {
    storage.setItem(storageKey, path);
  } catch {
    // No storage: the back button falls back to its default page.
  }
};

/** The page to go back to, or null when the tab hasn't seen one (Profile opened in a new tab). */
export const readReturnPath = (storage: Storage): string | null => {
  try {
    const path = storage.getItem(storageKey);
    return path !== null && isReturnPath(path) ? path : null;
  } catch {
    return null;
  }
};
