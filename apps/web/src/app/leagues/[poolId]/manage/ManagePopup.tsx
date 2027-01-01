'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useSyncExternalStore } from 'react';

import type { Route } from 'next';
import type { ReactNode } from 'react';

/** Where Manage opens as a popup over the league's page (#723). Narrower screens keep the page. */
export const POPUP_FROM = '(width >= 68.75rem)';

const subscribe = (onChange: () => void) => {
  const query = matchMedia(POPUP_FROM);
  query.addEventListener('change', onChange);
  return () => {
    query.removeEventListener('change', onChange);
  };
};

/**
 * Manage's frame: a plain block on phones and narrower screens, where Manage is a page of its own,
 * and from 68.75rem a modal dialog over the league's page (#723). Escape, a click outside and the
 * close link all go back to the league's table. The server and the first render draw the block, and
 * the CSS already places it where the dialog goes, so nothing jumps when the dialog takes over.
 */
export function ManagePopup({
  closeHref,
  labelledBy,
  className,
  children,
}: {
  /** Where closing goes: the league's table, which is what the popup covers. */
  readonly closeHref: Route;
  /** The id of the popup's heading. */
  readonly labelledBy: string;
  readonly className?: string;
  readonly children: ReactNode;
}) {
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const popup = useSyncExternalStore(
    subscribe,
    () => matchMedia(POPUP_FROM).matches,
    () => false,
  );

  useEffect(() => {
    const dialog = ref.current;
    if (!popup || !dialog) return;
    if (!dialog.open) dialog.showModal();
    const close = () => {
      router.push(closeHref);
    };
    const onCancel = (event: Event) => {
      event.preventDefault();
      close();
    };
    // A click on the dialog itself, not on anything in it, is on the backdrop around the panel.
    const onClick = (event: MouseEvent) => {
      if (event.target === dialog) close();
    };
    dialog.addEventListener('cancel', onCancel);
    dialog.addEventListener('click', onClick);
    return () => {
      dialog.removeEventListener('cancel', onCancel);
      dialog.removeEventListener('click', onClick);
    };
  }, [popup, closeHref, router]);

  return popup ? (
    <dialog ref={ref} className={className} aria-labelledby={labelledBy}>
      {children}
    </dialog>
  ) : (
    <div className={className}>{children}</div>
  );
}
