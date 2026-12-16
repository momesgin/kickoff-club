'use client';

import { Icon, Sheet } from '@kickoff/ui';
import { useRef, useState } from 'react';

import styles from './live-info-button.module.css';

const notes = [
  'Scores come from our football data provider. They can be a few minutes behind the game.',
  'This page updates by itself while it’s open.',
  'The match minute shows only when the provider sends it.',
  'Points count once a match is finished.',
];

/**
 * The info button next to the Live badge on Results (#269). It explains where live scores come
 * from, in the bottom sheet on phones and a dropdown under the button on wide screens.
 */
export function LiveInfoButton() {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={styles.button}
        aria-label="About live scores"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setOpen(true);
        }}
      >
        <Icon name="info" />
      </button>
      <Sheet
        open={open}
        onClose={() => {
          setOpen(false);
        }}
        title="About live scores"
        anchorRef={buttonRef}
      >
        <ul className={styles.notes}>
          {notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      </Sheet>
    </>
  );
}
