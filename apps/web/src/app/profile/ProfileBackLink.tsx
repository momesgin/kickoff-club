'use client';

import { useSyncExternalStore } from 'react';

import { AppLink } from '../../lib/nav.tsx';
import { readReturnPath } from '../../lib/routes/return-path.ts';

import type { LinkProps } from '@kickoff/ui';

// The stored page only changes on other pages, so there is nothing to listen to here.
const subscribe = () => () => undefined;

/**
 * The Profile page's back link: to the page the player came from (#548), or to `href` when the tab
 * hasn't seen one. The server and the first render use `href`, as the server can't read the tab's
 * storage.
 */
export function ProfileBackLink({ href, ...props }: LinkProps) {
  const returnPath = useSyncExternalStore(
    subscribe,
    () => readReturnPath(window.sessionStorage),
    () => null,
  );
  return <AppLink href={returnPath ?? href} {...props} />;
}
