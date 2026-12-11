'use client';

import { Button, EmptyState, FileRow } from '@kickoff/ui';
import { useEffect, useRef, useState } from 'react';

import styles from './import.module.css';

import type { ReadOutcome } from '../../../../../lib/import/read.ts';

interface Upload {
  readonly key: string;
  readonly name: string;
  readonly thumbnailUrl: string;
  /** Null while it's being read. */
  readonly outcome: ReadOutcome | null;
}

const failed: ReadOutcome = {
  status: 'error',
  message: 'Couldn’t send this one. Check your connection and try again.',
};

/**
 * "Add screenshots" (Penpot `phone / import-screenshots`): picks images and sends them one at a
 * time, each shown as a row while it's read. A read one moves into the saved list below (the
 * action refreshes the page); duplicates and problems stay here with what happened.
 */
export function Uploader({ read }: { readonly read: (form: FormData) => Promise<ReadOutcome> }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploads, setUploads] = useState<readonly Upload[]>([]);
  const urlsRef = useRef(new Set<string>());

  useEffect(() => {
    const held = urlsRef.current;
    return () => {
      for (const url of held) URL.revokeObjectURL(url);
    };
  }, []);

  const settle = (key: string, outcome: ReadOutcome) => {
    setUploads((current) =>
      outcome.status === 'read'
        ? current.filter((upload) => upload.key !== key)
        : current.map((upload) => (upload.key === key ? { ...upload, outcome } : upload)),
    );
  };

  const send = async (files: readonly File[]) => {
    const added = files.map((file) => {
      const thumbnailUrl = URL.createObjectURL(file);
      urlsRef.current.add(thumbnailUrl);
      return { key: crypto.randomUUID(), name: file.name, thumbnailUrl, outcome: null };
    });
    setUploads((current) => [...added, ...current]);
    // One at a time: each read takes a few seconds, and the server checks the caps per image.
    for (const [index, file] of files.entries()) {
      const upload = added[index];
      if (!upload) continue;
      const form = new FormData();
      form.set('image', file);
      let outcome: ReadOutcome;
      try {
        outcome = await read(form);
      } catch {
        outcome = failed;
      }
      settle(upload.key, outcome);
    }
  };

  const busy = uploads.some((upload) => upload.outcome === null);

  return (
    <>
      <EmptyState
        icon="info"
        heading="Add screenshots"
        body="Tables or picks grids from your old sheet, as many as you have: JPEG or PNG, up to 3.5 MB each. Each one is read and checked against itself."
        action={
          <Button
            kind="primary"
            iconStart="image"
            loading={busy}
            onClick={() => inputRef.current?.click()}
          >
            Choose images
          </Button>
        }
      />
      <input
        ref={inputRef}
        className={styles.fileInput}
        type="file"
        accept="image/jpeg,image/png"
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
          {uploads.map(({ key, name, thumbnailUrl, outcome }) => (
            <li key={key}>
              <FileRow
                thumbnailUrl={thumbnailUrl}
                {...(outcome === null
                  ? { title: name, detail: 'Reading…', status: 'reading' }
                  : outcome.status === 'error'
                    ? { title: name, detail: outcome.message, status: 'check' }
                    : {
                        title: outcome.reading.title,
                        detail: 'Already read: it’s in the list below',
                        status: 'read',
                      })}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
