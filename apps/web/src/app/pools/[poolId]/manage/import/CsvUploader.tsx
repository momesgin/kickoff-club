'use client';

import { Button, Notice } from '@kickoff/ui';
import { useRef, useState } from 'react';

import styles from './import.module.css';

import type { CsvOutcome } from '../../../../../lib/import/csv.ts';

const failed: CsvOutcome = {
  status: 'error',
  message: 'Couldn’t send this file. Check your connection and try again.',
};

const count = (n: number, one: string, many = `${one}s`) => `${String(n)} ${n === 1 ? one : many}`;

/** What happened to the file, in a line. */
const outcomeText = (outcome: CsvOutcome) => {
  if (outcome.status === 'error') return outcome.message;
  if (outcome.status === 'duplicate') return 'This file was added before: it’s in the list below.';
  return `Added ${count(outcome.grids, 'picks grid')} for ${count(outcome.players, 'player')}.`;
};

/**
 * "Add a CSV file" (#45): a Google Sheets or Forms export with a row per player and a column per
 * match. It is read on the server into picks grids, one per matchweek, which join the list below.
 */
export function CsvUploader({ read }: { readonly read: (form: FormData) => Promise<CsvOutcome> }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<CsvOutcome | null>(null);

  const send = async (file: File) => {
    setBusy(true);
    setOutcome(null);
    const form = new FormData();
    form.set('file', file);
    try {
      setOutcome(await read(form));
    } catch {
      setOutcome(failed);
    }
    setBusy(false);
  };

  return (
    <div className={styles.csv}>
      <p className={styles.csvText}>
        Have a Google Sheets or Forms export? Add it as a CSV file: a column called Name, and a
        column for each match, headed like “Arsenal v Everton”. Picks can be Home, Draw, Away or a
        team’s name.
      </p>
      <Button
        kind="secondary"
        iconStart="file"
        loading={busy}
        onClick={() => inputRef.current?.click()}
      >
        Choose a CSV file
      </Button>
      <input
        ref={inputRef}
        className={styles.fileInput}
        type="file"
        accept=".csv,text/csv"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void send(file);
        }}
      />
      {outcome && (
        <Notice
          kind={outcome.status === 'error' ? 'warning' : 'info'}
          icon={outcome.status === 'read' ? 'check' : 'info'}
          live
        >
          {outcomeText(outcome)}
        </Notice>
      )}
    </div>
  );
}
