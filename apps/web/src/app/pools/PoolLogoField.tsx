'use client';

import { Button, Notice, PoolLogo } from '@kickoff/ui';
import { useId, useRef, useState } from 'react';

import { drawLogo } from '../../lib/pools/draw-logo.ts';
import styles from './pool-logo-field.module.css';

import type { PoolLogoDefault } from '@kickoff/ui';

const ACCEPT = 'image/png,image/jpeg,image/webp,image/gif,image/svg+xml';

export interface PoolLogoFieldProps {
  /** The competition's default logo, shown until a picture is picked. */
  readonly fallback: PoolLogoDefault;
  /** "Premier League trophy (default)". */
  readonly defaultLabel: string;
  /** The picture's address (an uploaded logo, or a preview of a picked file). */
  readonly src?: string;
  /** While a pick is being saved: the buttons wait. */
  readonly busy?: boolean;
  /** A message from saving, shown under the field. */
  readonly error?: string;
  /** A file was picked and drawn small (a square WebP or PNG). */
  readonly onPick: (logo: Blob) => void;
  /** Go back to the default trophy. */
  readonly onReset: () => void;
  /** The line under the field. Settings leaves out "change it later in Settings". */
  readonly hint?: string;
  /**
   * Inside a settings row that opens in place, the row already names the field and the current
   * logo: the label is for screen readers only and the logo's name is left out.
   */
  readonly inRow?: boolean;
}

/**
 * The pool image field (Create a pool step 2, and Settings › Pool image): the logo as players see
 * it, with a button to upload an image or go back to the competition's trophy. The picture is
 * drawn into a small square in the browser before it goes anywhere.
 */
export function PoolLogoField({
  fallback,
  defaultLabel,
  src,
  busy = false,
  error,
  onPick,
  onReset,
  hint = 'Players see it next to the pool name. You can change it later in Settings.',
  inRow = false,
}: PoolLogoFieldProps) {
  const labelId = useId();
  const hintId = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [drawing, setDrawing] = useState(false);
  const [unreadable, setUnreadable] = useState(false);
  const waiting = busy || drawing;

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setUnreadable(false);
    setDrawing(true);
    try {
      onPick(await drawLogo(file, 'cover'));
    } catch {
      setUnreadable(true);
    } finally {
      setDrawing(false);
    }
  };

  return (
    <div className={styles.field} role="group" aria-labelledby={labelId} aria-describedby={hintId}>
      <span id={labelId} className={inRow ? styles.visuallyHidden : styles.label}>
        Pool image
      </span>
      <div className={styles.body}>
        <span className={styles.tile}>
          <PoolLogo fallback={fallback} {...(src !== undefined && { src })} />
        </span>
        <div className={styles.side}>
          {!inRow && (
            <span className={styles.current}>
              {src === undefined ? defaultLabel : 'Your image'}
            </span>
          )}
          <div className={styles.buttons}>
            <Button
              kind="outline"
              iconStart="image"
              loading={waiting}
              onClick={() => {
                fileRef.current?.click();
              }}
            >
              {src === undefined ? 'Upload an image' : 'Change'}
            </Button>
            {src !== undefined && (
              <Button kind="outline" disabled={waiting} onClick={onReset}>
                Use the trophy
              </Button>
            )}
          </div>
        </div>
      </div>
      <input
        ref={fileRef}
        className={styles.file}
        type="file"
        accept={ACCEPT}
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          const input = event.currentTarget;
          void pick(input.files?.[0]).then(() => {
            // Picking the same file again still counts as a pick.
            input.value = '';
          });
        }}
      />
      <span id={hintId} className={styles.hint}>
        {hint}
      </span>
      {(unreadable || error !== undefined) && (
        <Notice kind="danger" live>
          {unreadable ? 'That file couldn’t be read as an image. Try another one.' : error}
        </Notice>
      )}
    </div>
  );
}
