'use client';

import { Button, Notice, Sheet } from '@kickoff/ui';
import { useEffect, useState } from 'react';

import { makeRecapFile } from '../../../../../../lib/recap/draw.ts';
import { recapAlt } from '../../../../../../lib/recap/view.ts';
import styles from './share-recap.module.css';

import type { RecapPicture } from '../../../../../../lib/recap/view.ts';

interface Ready {
  readonly file: File;
  readonly url: string;
  /** The browser can hand the file to the phone's share menu. */
  readonly shares: boolean;
}

/** `canShare` is missing in browsers without the share menu, whatever its type says. */
const canShare = (file: File): boolean =>
  typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });

/**
 * "Matchweek 17 is finished", with the recap picture for the admin to send to the group (#599).
 * The picture is drawn when the preview opens, so it is ready before Share is pressed: the share
 * menu only opens straight after a tap.
 */
export function ShareRecap({ picture }: { readonly picture: RecapPicture }) {
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState<Ready>();
  const [problem, setProblem] = useState<string>();
  const url = ready?.url;

  useEffect(() => {
    if (url === undefined) return;
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [url]);

  const openPreview = async () => {
    setOpen(true);
    setReady(undefined);
    setProblem(undefined);
    try {
      const file = await makeRecapFile(picture);
      setReady({ file, url: URL.createObjectURL(file), shares: canShare(file) });
    } catch {
      setProblem('The picture didn’t load. Close this and try again.');
    }
  };

  const share = async ({ file }: Ready) => {
    setProblem(undefined);
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      // Closing the share menu without choosing an app isn't a problem.
      if (error instanceof DOMException && error.name === 'AbortError') return;
      setReady((now) => now && { ...now, shares: false });
      setProblem('Sharing didn’t work here. Save the picture and send it yourself.');
    }
  };

  const save = ({ file, url: href }: Ready) => {
    const link = document.createElement('a');
    link.href = href;
    link.download = file.name;
    link.click();
  };

  return (
    <section className={styles.card} aria-labelledby="recap">
      <h2 id="recap" className={styles.title}>{`${picture.round} is finished`}</h2>
      <p className={styles.line}>Send the group a picture of the winner and the table.</p>
      <Button
        kind="secondary"
        fullWidth
        aria-haspopup="dialog"
        onClick={() => {
          void openPreview();
        }}
      >
        Share recap
      </Button>
      <Sheet
        open={open}
        onClose={() => {
          setOpen(false);
        }}
        title={`${picture.round} recap`}
      >
        <div className={styles.preview}>
          {problem !== undefined && (
            <Notice kind="danger" live>
              {problem}
            </Notice>
          )}
          {ready && (
            // eslint-disable-next-line @next/next/no-img-element -- a local preview (blob: URL), nothing to optimise
            <img className={styles.picture} src={ready.url} alt={recapAlt(picture)} />
          )}
          {(ready !== undefined || problem === undefined) && (
            <div className={styles.actions}>
              <Button
                fullWidth
                iconStart={ready?.shares === false ? 'download' : 'share'}
                loading={ready === undefined}
                disabled={ready === undefined}
                onClick={() => {
                  if (ready === undefined) return;
                  if (ready.shares) void share(ready);
                  else save(ready);
                }}
              >
                {ready?.shares === false ? 'Save picture' : 'Share'}
              </Button>
            </div>
          )}
        </div>
      </Sheet>
    </section>
  );
}
