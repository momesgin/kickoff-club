'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

import { rememberReturnPath } from '../../lib/routes/return-path.ts';

/** Remembers each page outside Profile, for the Profile page's back button (#548). Renders nothing. */
export function ReturnPathTracker() {
  const pathname = usePathname();
  useEffect(() => {
    rememberReturnPath(window.sessionStorage, `${pathname}${window.location.search}`);
  }, [pathname]);
  return null;
}
