'use client';

import { Button, ChoiceCards, Icon, Notice } from '@kickoff/ui';
import { useActionState, useEffect, useRef, useState } from 'react';

import styles from '../../manage.module.css';

import type { DetailState, WhoCanJoin } from './actions.ts';

/**
 * Who can join, with Save and Cancel (#531): the two choices of Create a league, and a private
 * league where the admin approves each player (#713). It sits inside a settings row that opens in
 * place, like the name and the prize note.
 */
export function VisibilityForm({
  action,
  current,
}: {
  readonly action: (previous: DetailState, form: FormData) => Promise<DetailState>;
  readonly current: WhoCanJoin;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const [visibility, setVisibility] = useState<WhoCanJoin>(current);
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
            description: 'Anyone with your invite link or code joins at once.',
            tile: <Icon name="lock" />,
          },
          {
            value: 'approval',
            label: 'Private, you approve',
            description: 'They ask with your invite link or code, and you approve each player.',
            tile: <Icon name="manage" />,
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
      {visibility !== 'public' && current === 'public' && (
        <Notice kind="info" icon="info">
          Players already in stay in. New players need your invite link
          {visibility === 'approval' ? ' and your approval' : ''}.
        </Notice>
      )}
      {visibility === 'private' && current === 'approval' && (
        <Notice kind="info" icon="info">
          This is for new players. Anyone already waiting still needs your answer in Members.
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
