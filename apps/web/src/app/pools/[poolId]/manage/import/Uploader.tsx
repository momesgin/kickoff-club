'use client';

import { Button, EmptyState, FileRow } from '@kickoff/ui';
import { useEffect, useRef, useState } from 'react';

import styles from './import.module.css';

import type { CsvOutcome } from '../../../../../lib/import/csv.ts';
import type { ReadOutcome } from '../../../../../lib/import/read.ts';
import type { FileRowProps } from '@kickoff/ui';

type Outcome =
  | { readonly kind: 'image'; readonly outcome: ReadOutcome }
  | { readonly kind: 'csv'; readonly outcome: CsvOutcome };

interface Upload {
  readonly key: string;
  readonly name: string;
  /** Only for an image. */
  readonly thumbnailUrl?: string;
  /** Null while it's being read. */
  readonly result: Outcome | null;
}

const failedMessage = 'Couldn’t send this one. Check your connection and try again.';

const count = (n: number, one: string, many = `${one}s`) => `${String(n)} ${n === 1 ? one : many}`;

const isCsv = (file: File) => file.type === 'text/csv' || file.name.toLowerCase().endsWith('.csv');

/** A read image moves into the list below, so its row goes. A CSV's row says what it added. */
const settled = ({ kind, outcome }: Outcome) => kind === 'image' && outcome.status === 'read';

const rowOf = (name: string, result: Outcome | null): Omit<FileRowProps, 'thumbnailUrl'> => {
  if (result === null) return { title: name, detail: 'Reading…', status: 'reading' };
  const { outcome } = result;
  if (outcome.status === 'error') return { title: name, detail: outcome.message, status: 'check' };
  if (result.kind === 'image' && result.outcome.status === 'duplicate') {
    return {
      title: result.outcome.reading.title,
      detail: 'Already read: it’s in the list below',
      status: 'read',
    };
  }
  if (result.kind === 'csv' && result.outcome.status === 'read') {
    const { grids, players } = result.outcome;
    return {
      title: name,
      detail: `Added ${count(grids, 'picks grid')} for ${count(players, 'player')}`,
      status: 'read',
    };
  }
  return { title: name, detail: 'Added before: it’s in the list below', status: 'read' };
};

/**
 * "Add your old results" (Penpot `phone / import-screenshots`): one button for screenshots and
 * CSV files (#45). Files are sent one at a time, each shown as a row while it's read. A read image
 * moves into the saved list below (the action refreshes the page); a CSV, duplicates and problems
 * stay here with what happened.
 */
export function Uploader({
  readImage,
  readCsv,
}: {
  readonly readImage: (form: FormData) => Promise<ReadOutcome>;
  readonly readCsv: (form: FormData) => Promise<CsvOutcome>;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploads, setUploads] = useState<readonly Upload[]>([]);
  const urlsRef = useRef(new Set<string>());

  useEffect(() => {
    const held = urlsRef.current;
    return () => {
      for (const url of held) URL.revokeObjectURL(url);
    };
  }, []);

  const settle = (key: string, result: Outcome) => {
    setUploads((current) =>
      settled(result)
        ? current.filter((upload) => upload.key !== key)
        : current.map((upload) => (upload.key === key ? { ...upload, result } : upload)),
    );
  };

  const readOne = async (file: File): Promise<Outcome> => {
    const form = new FormData();
    if (isCsv(file)) {
      form.set('file', file);
      try {
        return { kind: 'csv', outcome: await readCsv(form) };
      } catch {
        return { kind: 'csv', outcome: { status: 'error', message: failedMessage } };
      }
    }
    form.set('image', file);
    try {
      return { kind: 'image', outcome: await readImage(form) };
    } catch {
      return { kind: 'image', outcome: { status: 'error', message: failedMessage } };
    }
  };

  const send = async (files: readonly File[]) => {
    const added = files.map((file): Upload => {
      const key = crypto.randomUUID();
      if (isCsv(file)) return { key, name: file.name, result: null };
      const thumbnailUrl = URL.createObjectURL(file);
      urlsRef.current.add(thumbnailUrl);
      return { key, name: file.name, thumbnailUrl, result: null };
    });
    setUploads((current) => [...added, ...current]);
    // One at a time: each read takes a few seconds, and the server checks the caps per image.
    for (const [index, file] of files.entries()) {
      const upload = added[index];
      if (!upload) continue;
      settle(upload.key, await readOne(file));
    }
  };

  const busy = uploads.some((upload) => upload.result === null);

  return (
    <>
      <EmptyState
        icon="info"
        heading="Add your old results"
        body="Screenshots of your old sheet (JPEG or PNG, up to 3.5 MB each), or a CSV export from Google Sheets or Forms. Add as many as you have."
        action={
          <Button
            kind="outline"
            iconStart="plus"
            loading={busy}
            onClick={() => inputRef.current?.click()}
          >
            Upload files
          </Button>
        }
      />
      <p className={styles.help}>
        A CSV needs a Name column and a column for each match, headed like “Arsenal v Everton”.
        Picks can be Home, Draw, Away or a team’s name.
      </p>
      <input
        ref={inputRef}
        className={styles.fileInput}
        type="file"
        accept="image/jpeg,image/png,.csv,text/csv"
        multiple
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          event.target.value = '';
          if (files.length > 0) void send(files);
        }}
      />
      {uploads.length > 0 && (
        <ul className={styles.rows} aria-live="polite">
          {uploads.map(({ key, name, thumbnailUrl, result }) => (
            <li key={key}>
              <FileRow
                {...(thumbnailUrl === undefined ? {} : { thumbnailUrl })}
                {...rowOf(name, result)}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
