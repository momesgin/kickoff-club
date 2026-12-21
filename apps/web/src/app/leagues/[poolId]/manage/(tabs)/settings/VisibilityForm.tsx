'use client';

import { Button, ChoiceCards, Icon, Notice } from '@kickoff/ui';
import { useActionState, useEffect, useRef, useState } from 'react';

import styles from '../../manage.module.css';

import type { DetailState } from './actions.ts';

type Visibility = 'private' | 'public';

/**
 * Who can join, with Save and Cancel (#531): the same two choices as in Create a league. It sits
 * inside a settings row that opens in place, like the name and the prize note.
 */
export function VisibilityForm({
  action,
  current,
}: {
  readonly action: (previous: DetailState, form: FormData) => Promise<DetailState>;
  readonly current: Visibility;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const [visibility, setVisibility] = useState<Visibility>(current);
  const formRef = useRef<HTMLFormElement>(null);
  const error = state !== null && 'error' in state ? state.error : undefined;

  // Once saved, the row closes and shows the new value.
  useEffect(() => {
    if (state !== null && 'saved' in state) close();
  }, [state]);

  function close() {
    const details = formRef.current?.closest('details');
    if (details) details.open = false;
  }

  return (
    <form ref={formRef} action={formAction} className={styles.form}>
      <ChoiceCards
        legend="Who can join"
        showLegend={false}
        name="visibility"
        options={[
          {
            value: 'private',
            label: 'Private',
            description: 'Join with your invite link or code. You approve each player.',
            tile: <Icon name="lock" />,
          },
          {
            value: 'public',
            label: 'Public',
            description: 'Anyone can find it in search and join at once.',
            tile: <Icon name="globe" />,
          },
        ]}
        value={visibility}
        onChange={setVisibility}
      />
      {visibility === 'public' && (
        <Notice kind="warning" icon="info">
          People you don’t know will see the league’s name, logo, description and prize note.
        </Notice>
      )}
      {visibility === 'private' && current === 'public' && (
        <Notice kind="info" icon="info">
          Players already in stay in. New players need your invite link and your yes.
        </Notice>
      )}
      {error !== undefined && (
        <Notice kind="danger" live>
          {error}
        </Notice>
      )}
      <div className={styles.formActions}>
        <Button
          type="button"
          kind="outline"
          fullWidth
          disabled={pending}
          onClick={() => {
            setVisibility(current);
            close();
          }}
        >
          Cancel
        </Button>
        <Button type="submit" kind="secondary" fullWidth loading={pending}>
          Save
        </Button>
      </div>
    </form>
  );
}
