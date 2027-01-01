'use client';

import { useEffect, useEffectEvent, useId, useRef } from 'react';

import { Icon } from '../Icon/Icon.tsx';
import styles from './Sheet.module.css';

import type { ReactNode, RefObject } from 'react';

export interface SheetProps {
  open: boolean;
  /** Called when the sheet asks to close: Escape, a tap outside, or a choice made inside. */
  onClose: () => void;
  /** Names the sheet for screen readers and shows as its heading on phones. */
  title: string;
  /** A line under the title, e.g. "Full time · data feed says 1–1". */
  subtitle?: string;
  /** Shown above the title, apart from the rest, e.g. how picks are kept private. */
  lead?: ReactNode;
  /**
   * The button that opened it. On wide screens the sheet becomes a dropdown under this element;
   * without one it stays a sheet. Focus goes back to it on close either way.
   */
  anchorRef?: RefObject<HTMLElement | null>;
  /**
   * `list` (default): plain rows on the surface colour, like the pool switcher. `options`: card
   * rows on the page colour, for `OptionItem`s.
   */
  variant?: 'list' | 'options';
  /**
   * Without an anchor, wide screens get a dialog in the middle of the screen (the default since
   * #559) instead of a full-width sheet. `false` keeps the full-width sheet.
   */
  centred?: boolean;
  /**
   * How wide the dialog in the middle is. `small` (default) suits rows to choose from; `medium` a
   * form, and `large` two columns. Those two have more room around them.
   */
  size?: 'small' | 'medium' | 'large';
  /** A cross at the end of the title, for a dialog with no row or button that closes it. */
  closeButton?: boolean;
  /** Hide the title on screen when the dropdown's context already says it (it is still read). */
  hideTitleWhenAnchored?: boolean;
  children: ReactNode;
  className?: string;
}

/**
 * A bottom sheet on phones and an anchored dropdown or a centred dialog on wide screens (Penpot
 * `overlay / pool-switcher`, `overlay / options-sheet`). Built on the native modal `<dialog>`: the browser
 * makes the page behind it inert (the focus trap), closes it on Escape and puts focus back on the
 * button that opened it. We add closing on a tap outside, and the anchoring.
 */
export function Sheet({
  open,
  onClose,
  title,
  subtitle,
  lead,
  anchorRef,
  variant = 'list',
  centred = true,
  size = 'small',
  closeButton = false,
  hideTitleWhenAnchored = false,
  children,
  className,
}: SheetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const subtitleId = useId();
  // CSS anchor names are global, so each sheet gets its own from useId (minus the colons).
  const anchorName = `--sheet-${useId().replaceAll(':', '')}`;
  const anchored = anchorRef !== undefined;

  // Open and close the native dialog to match the `open` prop.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      // Start on the sheet itself rather than its first row: a ring on the first choice reads as
      // "already chosen", and screen readers announce the sheet's name first. Tab reaches the rows.
      dialog.focus();
      // A long list opens on the current choice, in the middle where it fits (#546). The dialog
      // is the scroller.
      const current = dialog.querySelector('[aria-current]');
      if (current) {
        const box = dialog.getBoundingClientRect();
        const row = current.getBoundingClientRect();
        dialog.scrollTop += row.top - box.top - (box.height - row.height) / 2;
      }
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // Every way of closing goes through the owner's `onClose`, so its state stays the one source of
  // truth: Escape, other close requests (the Android back gesture), and a tap on the backdrop.
  // The dialog element itself only receives clicks on the backdrop, as the content fills it.
  const requestClose = useEffectEvent(() => {
    onClose();
  });
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      requestClose();
    };
    const onCancel = (event: Event) => {
      event.preventDefault();
      requestClose();
    };
    const onClick = (event: MouseEvent) => {
      if (event.target === dialog) requestClose();
    };
    dialog.addEventListener('keydown', onKeyDown);
    dialog.addEventListener('cancel', onCancel);
    dialog.addEventListener('click', onClick);
    return () => {
      dialog.removeEventListener('keydown', onKeyDown);
      dialog.removeEventListener('cancel', onCancel);
      dialog.removeEventListener('click', onClick);
    };
  }, []);

  // Name the trigger as this sheet's anchor, for `position-anchor` in the CSS.
  useEffect(() => {
    const anchor = anchorRef?.current;
    if (!anchor) return;
    anchor.style.setProperty('anchor-name', anchorName);
    return () => {
      anchor.style.removeProperty('anchor-name');
    };
  }, [anchorRef, anchorName]);

  const classes = [
    styles.sheet,
    styles[variant],
    anchored && styles.anchored,
    centred && !anchored && styles.centred,
    centred && !anchored && size !== 'small' && styles[size],
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const heading = (
    <h2 id={titleId} className={styles.title} dir="auto">
      {title}
    </h2>
  );

  return (
    <dialog
      ref={dialogRef}
      // In the tab order so a long list with nothing to press (who picked what) can still be
      // scrolled from the keyboard, as axe asks of a scrolling region.
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the dialog is the scroller
      tabIndex={0}
      className={classes}
      style={anchored ? { positionAnchor: anchorName } : undefined}
      aria-labelledby={titleId}
      aria-describedby={subtitle ? subtitleId : undefined}
      // Other close requests (the Android back gesture) close the dialog natively; tell the owner.
      onClose={() => {
        if (open) onClose();
      }}
    >
      <div className={styles.content}>
        <div className={styles.grabber} aria-hidden="true" />
        {lead !== undefined && <div className={styles.lead}>{lead}</div>}
        <div
          className={[styles.header, hideTitleWhenAnchored && anchored && styles.titleHidden]
            .filter(Boolean)
            .join(' ')}
        >
          {closeButton ? (
            <div className={styles.titleRow}>
              {heading}
              <button type="button" className={styles.close} aria-label="Close" onClick={onClose}>
                <Icon name="close" />
              </button>
            </div>
          ) : (
            heading
          )}
          {subtitle && (
            <p id={subtitleId} className={styles.subtitle}>
              {subtitle}
            </p>
          )}
        </div>
        <div className={styles.body}>{children}</div>
      </div>
    </dialog>
  );
}
