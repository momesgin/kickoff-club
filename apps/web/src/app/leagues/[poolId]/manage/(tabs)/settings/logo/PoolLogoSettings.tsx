'use client';

import { Button } from '@kickoff/ui';
import { useEffect, useRef, useState, useTransition } from 'react';

import { PoolLogoField } from '../../../../../PoolLogoField.tsx';
import styles from '../../../manage.module.css';

import type { PoolLogoResult } from './actions.ts';
import type { PoolLogoDefault } from '@kickoff/ui';

/** A change the admin made but hasn't saved yet. */
type Draft =
  { readonly kind: 'new'; readonly blob: Blob; readonly url: string } | { readonly kind: 'remove' };

/**
 * Settings › Pool image, opened in place: the logo field with Save and Cancel. A new image or a
 * removal shows as a preview first, and nothing is stored until Save. Save (once stored) or Cancel
 * closes the row again.
 */
export function PoolLogoSettings({
  fallback,
  defaultLabel,
  src,
  save,
  reset,
}: {
  readonly fallback: PoolLogoDefault;
  readonly defaultLabel: string;
  /** The uploaded logo's address, when the pool has one. */
  readonly src?: string;
  readonly save: (form: FormData) => Promise<PoolLogoResult>;
  readonly reset: () => Promise<PoolLogoResult>;
}) {
  const [draft, setDraft] = useState<Draft>();
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const rootRef = useRef<HTMLDivElement>(null);

  // A preview's address is let go once it isn't shown any more.
  useEffect(() => {
    if (draft?.kind !== 'new') return;
    return () => {
      URL.revokeObjectURL(draft.url);
    };
  }, [draft]);

  // Closing the row drops a change that wasn't saved.
  useEffect(() => {
    const details = rootRef.current?.closest('details');
    if (!details) return;
    const onToggle = () => {
      if (!details.open) {
        setDraft(undefined);
        setError(undefined);
      }
    };
    details.addEventListener('toggle', onToggle);
    return () => {
      details.removeEventListener('toggle', onToggle);
    };
  }, []);

  const close = () => {
    const details = rootRef.current?.closest('details');
    if (details) details.open = false;
    setDraft(undefined);
    setError(undefined);
  };

  const shown = draft === undefined ? src : draft.kind === 'new' ? draft.url : undefined;
  const status =
    draft === undefined
      ? undefined
      : draft.kind === 'new'
        ? 'New image, not saved yet'
        : 'Back to the trophy, not saved yet';

  const onSave = () => {
    if (draft === undefined) return;
    setError(undefined);
    startTransition(async () => {
      let result: PoolLogoResult;
      if (draft.kind === 'new') {
        const form = new FormData();
        form.set('logo', draft.blob);
        result = await save(form);
      } else {
        result = await reset();
      }
      // The page draws again with the new logo; only a failure comes back here.
      if (result?.error === undefined) close();
      else setError(result.error);
    });
  };

  return (
    <div ref={rootRef} className={styles.form}>
      <PoolLogoField
        fallback={fallback}
        defaultLabel={defaultLabel}
        {...(shown !== undefined && { src: shown })}
        {...(status !== undefined && { status })}
        hint="Players see it next to the league name."
        inRow
        busy={pending}
        {...(error !== undefined && { error })}
        onPick={(blob) => {
          setError(undefined);
          setDraft({ kind: 'new', blob, url: URL.createObjectURL(blob) });
        }}
        onRemove={() => {
          setError(undefined);
          // Taking off a new image that was never saved just goes back to what is stored.
          setDraft(src === undefined ? undefined : { kind: 'remove' });
        }}
      />
      {draft !== undefined && (
        <div className={styles.formActions}>
          <Button type="button" kind="outline" fullWidth disabled={pending} onClick={close}>
            Cancel
          </Button>
          <Button type="button" kind="secondary" fullWidth loading={pending} onClick={onSave}>
            Save
          </Button>
        </div>
      )}
    </div>
  );
}
