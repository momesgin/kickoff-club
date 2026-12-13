'use client';

import { useState, useTransition } from 'react';

import { PoolLogoField } from '../../../../../PoolLogoField.tsx';

import type { PoolLogoResult } from './actions.ts';
import type { PoolLogoDefault } from '@kickoff/ui';

/** Settings › Pool image, opened in place: the logo field, saving each change straight away. */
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
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const run = (action: () => Promise<PoolLogoResult>) => {
    setError(undefined);
    startTransition(async () => {
      // The page draws again with the new logo; only a failure comes back here.
      setError((await action())?.error);
    });
  };

  return (
    <PoolLogoField
      fallback={fallback}
      defaultLabel={defaultLabel}
      {...(src !== undefined && { src })}
      hint="Players see it next to the pool name."
      inRow
      busy={pending}
      {...(error !== undefined && { error })}
      onPick={(logo) => {
        const form = new FormData();
        form.set('logo', logo);
        run(() => save(form));
      }}
      onReset={() => {
        run(reset);
      }}
    />
  );
}
