'use client';

import { buttonClassName, Icon, Sheet } from '@kickoff/ui';
import Link from 'next/link';
import { useState } from 'react';

import { opensPopup } from '../../../_shared/WideLink.tsx';

import type { Route } from 'next';
import type { ReactNode } from 'react';

/**
 * "Add players" on Members: the Invite players page on phones, and the same content as a popup on
 * wide screens, so the admin stays on Members (#708).
 */
export function InvitePopup({
  href,
  startOpen,
  className,
  children,
}: {
  /** The Invite players page. */
  readonly href: Route;
  /** Open from the start, as when the page is opened with `?invite`. */
  readonly startOpen: boolean;
  readonly className?: string | undefined;
  readonly children: ReactNode;
}) {
  const [open, setOpen] = useState(startOpen);

  return (
    <>
      <Link
        href={href}
        className={buttonClassName({ kind: 'secondary', fullWidth: true, className })}
        onClick={(event) => {
          if (!opensPopup(event)) return;
          event.preventDefault();
          setOpen(true);
        }}
      >
        <Icon name="plus" />
        Add players
      </Link>
      <Sheet
        open={open}
        onClose={() => {
          setOpen(false);
          // So a reload doesn't open it again.
          if (window.location.search !== '') {
            window.history.replaceState(null, '', window.location.pathname);
          }
        }}
        title="Invite players"
        size="medium"
        closeButton
      >
        {children}
      </Sheet>
    </>
  );
}
