'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import type { LinkProps } from '@kickoff/ui';
import type { Route } from 'next';
import type { MouseEvent } from 'react';

/**
 * A plain click on a wide screen, where a page one level under another opens as a popup. A click
 * meant for a new tab or window still gets the page.
 */
export const opensPopup = (event: MouseEvent): boolean =>
  event.button === 0 &&
  !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) &&
  window.matchMedia('(width >= 48rem)').matches;

/** A link to a page on phones, and on wide screens to the address that opens it as a popup. */
export function WideLink({
  href,
  wideHref,
  children,
  ...props
}: LinkProps & { readonly wideHref: string }) {
  const router = useRouter();
  return (
    <Link
      href={href as Route}
      {...props}
      onClick={(event) => {
        if (!opensPopup(event)) return;
        event.preventDefault();
        router.push(wideHref as Route, { scroll: false });
      }}
    >
      {children}
    </Link>
  );
}
