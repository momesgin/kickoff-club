'use client';

import { Icon, Notice, PoolLogo, Sheet, SheetItem } from '@kickoff/ui';
import { useId, useRef, useState } from 'react';

import { drawLogo } from '../../lib/pools/draw-logo.ts';
import styles from './pool-logo-field.module.css';

import type { PoolLogoDefault } from '@kickoff/ui';
import type { ChangeEvent, RefObject } from 'react';

const ACCEPT = 'image/png,image/jpeg,image/webp,image/gif,image/svg+xml';

export interface PoolLogoFieldProps {
  /** The competition's default logo, shown until a picture is picked. */
  readonly fallback: PoolLogoDefault;
  /** "Premier League trophy (default)". */
  readonly defaultLabel: string;
  /** The picture's address (an uploaded logo, or a preview of a picked file). */
  readonly src?: string;
  /** Replaces the line that names the logo, e.g. "New image, not saved yet". */
  readonly status?: string;
  /** While a pick is being saved: the image waits. */
  readonly busy?: boolean;
  /** A message from saving, shown under the field. */
  readonly error?: string;
  /** A file was picked and drawn small (a square WebP or PNG). */
  readonly onPick: (logo: Blob) => void;
  /** Take the picture off, so the pool shows the competition's trophy again. */
  readonly onRemove: () => void;
  /** The line under the field. Settings leaves out "change it later in Settings". */
  readonly hint?: string;
  /** Inside a settings row that opens in place, the row already names the field (#239). */
  readonly inRow?: boolean;
}

/**
 * The pool image field (Create a pool step 2, and Settings › Pool image). The logo is the button:
 * with no picture yet a tap opens the file picker, with one it opens a sheet to choose a new
 * image or remove it, which goes back to the trophy. The picture is drawn into a small square in
 * the browser before it goes anywhere.
 */
export function PoolLogoField({
  fallback,
  defaultLabel,
  src,
  status,
  busy = false,
  error,
  onPick,
  onRemove,
  hint = 'Players see it next to the league name. You can change it later in Settings.',
  inRow = false,
}: PoolLogoFieldProps) {
  const labelId = useId();
  const hintId = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  // The open sheet makes the rest of the page inert, so it has its own file input.
  const sheetFileRef = useRef<HTMLInputElement>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [unreadable, setUnreadable] = useState(false);
  const waiting = busy || drawing;

  const pick = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    setSheetOpen(false);
    if (!file) return;
    setUnreadable(false);
    setDrawing(true);
    try {
      onPick(await drawLogo(file, 'cover'));
    } catch {
      setUnreadable(true);
    } finally {
      setDrawing(false);
      // Picking the same file again still counts as a pick.
      input.value = '';
    }
  };

  const fileInput = (ref: RefObject<HTMLInputElement | null>) => (
    <input
      ref={ref}
      className={styles.file}
      type="file"
      accept={ACCEPT}
      tabIndex={-1}
      aria-hidden="true"
      onChange={(event) => void pick(event)}
    />
  );

  return (
    <div className={styles.field} role="group" aria-labelledby={labelId} aria-describedby={hintId}>
      <span id={labelId} className={inRow ? styles.visuallyHidden : styles.label}>
        League image
      </span>
      <div className={styles.body}>
        <button
          type="button"
          className={styles.tile}
          disabled={waiting}
          aria-busy={waiting}
          aria-haspopup={src === undefined ? undefined : 'dialog'}
          onClick={() => {
            if (src === undefined) fileRef.current?.click();
            else setSheetOpen(true);
          }}
        >
          <PoolLogo fallback={fallback} {...(src !== undefined && { src })} />
          <span className={styles.badge}>
            <Icon name="image" />
          </span>
          <span className={styles.visuallyHidden}>
            {src === undefined ? 'Upload an image' : 'Change league image'}
          </span>
        </button>
        <div className={styles.side}>
          {/* In a settings row, the row already names the logo; only a change still to save shows. */}
          {(!inRow || status !== undefined) && (
            <span className={styles.current}>
              {status ?? (src === undefined ? defaultLabel : 'Your image')}
            </span>
          )}
          <span className={styles.tap}>
            {waiting ? 'Getting the image ready…' : 'Tap the image to change it.'}
          </span>
        </div>
      </div>
      {fileInput(fileRef)}
      <span id={hintId} className={styles.hint}>
        {hint}
      </span>
      {(unreadable || error !== undefined) && (
        <Notice kind="danger" live>
          {unreadable ? 'That file couldn’t be read as an image. Try another one.' : error}
        </Notice>
      )}
      <Sheet
        open={sheetOpen}
        onClose={() => {
          setSheetOpen(false);
        }}
        title="League image"
      >
        <SheetItem
          leading={<Icon name="image" />}
          onClick={() => {
            sheetFileRef.current?.click();
          }}
        >
          Choose a new image
        </SheetItem>
        <SheetItem
          kind="danger"
          leading={<Icon name="close" />}
          detail="Goes back to the trophy"
          onClick={() => {
            setSheetOpen(false);
            onRemove();
          }}
        >
          Remove image
        </SheetItem>
        {fileInput(sheetFileRef)}
      </Sheet>
    </div>
  );
}
