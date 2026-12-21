'use client';

import { Badge, Button, Notice, Shirt } from '@kickoff/ui';
import { useEffect, useRef, useState, useTransition } from 'react';

import { cutLogos, imageToSend } from '../../../../../../../lib/pools/cut-logos.ts';
import { drawLogo } from '../../../../../../../lib/pools/draw-logo.ts';
import {
  checkRows,
  checkSummary,
  pickTeam,
  saveLabel,
} from '../../../../../../../lib/pools/logo-check.ts';
import { MAX_LOGO_FILES } from '../../../../../../../lib/pools/logo-limits.ts';
import manage from '../../../manage.module.css';
import styles from './logos.module.css';

import type { CheckRow } from '../../../../../../../lib/pools/logo-check.ts';
import type { FindLogosOutcome } from '../../../../../../../lib/pools/logo-sheet.ts';
import type { LogoResult } from './actions.ts';

export interface LogoTeam {
  readonly id: string;
  readonly name: string;
  readonly shortName: string;
  readonly code: string;
  readonly colour: string;
  /** The logo's address, when the team has one. */
  readonly logo?: string;
}

interface Drawn {
  readonly blob: Blob;
  readonly previewUrl: string;
}

const ACCEPT = 'image/png,image/jpeg,image/webp,image/gif,image/svg+xml';
/** Logos per call: well under the server action's size limit. */
const BATCH = 10;

const statusBadge = {
  matched: { kind: 'success', label: 'Matched' },
  check: { kind: 'warning', label: 'Check' },
  none: { kind: 'warning', label: 'Pick a team' },
} as const;

/**
 * Team images (Penpot `phone / manage-team-logos` and `-check`, #211). The admin says they may use
 * the logos, uploads one file per team or many at once, and checks how the files were matched to
 * teams before anything is saved. Each image is drawn small in the browser first. Where image
 * reading is on, one image of every logo works too (#212): the server finds the logos, the
 * browser cuts them out, and they go through the same check.
 */
export function TeamLogos({
  teams,
  everyLeague = false,
  save,
  find,
  remove,
  removeAll,
}: {
  readonly teams: readonly LogoTeam[];
  /**
   * The images are saved on the teams themselves and show in every league (#511), as on a
   * competition league like EPL. Otherwise they are this league's own (#211).
   */
  readonly everyLeague?: boolean;
  readonly save: (form: FormData) => Promise<LogoResult>;
  /** Finds the logos in one image; left out when image reading is off. */
  readonly find?: (form: FormData) => Promise<FindLogosOutcome>;
  readonly remove: (teamId: string) => Promise<void>;
  readonly removeAll: () => Promise<void>;
}) {
  const manyRef = useRef<HTMLInputElement>(null);
  const oneRef = useRef<HTMLInputElement>(null);
  const sheetRef = useRef<HTMLInputElement>(null);
  const targetRef = useRef<string | null>(null);
  const urlsRef = useRef(new Set<string>());
  const [rows, setRows] = useState<CheckRow[] | null>(null);
  const [drawn, setDrawn] = useState<ReadonlyMap<string, Drawn>>(() => new Map());
  const [unreadable, setUnreadable] = useState<readonly string[]>([]);
  /** What the check screen lists: uploaded files, or logos cut from one image. */
  const [unit, setUnit] = useState<'file' | 'logo'>('file');
  /** Logos the reader named from the badge alone, not from text by it. */
  const [fromBadge, setFromBadge] = useState<ReadonlySet<string>>(() => new Set());
  const [message, setMessage] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [confirmingRemoveAll, setConfirmingRemoveAll] = useState(false);
  /** A new image picked for one team, shown in its row until Save or Cancel. */
  const [picked, setPicked] = useState<{ teamId: string; image: Drawn } | null>(null);
  const [reading, setReading] = useState(false);
  const [finding, setFinding] = useState(false);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const held = urlsRef.current;
    return () => {
      for (const url of held) URL.revokeObjectURL(url);
    };
  }, []);

  const withLogo = teams.filter((team) => team.logo !== undefined).length;
  const teamName = new Map(teams.map((team) => [team.id, team.name]));

  const keep = (blob: Blob) => {
    const previewUrl = URL.createObjectURL(blob);
    urlsRef.current.add(previewUrl);
    return { blob, previewUrl };
  };

  const draw = async (files: readonly File[]) => {
    const done = new Map<string, Drawn>();
    const failed: string[] = [];
    const named: { key: string; name: string }[] = [];
    for (const file of files) {
      try {
        const key = crypto.randomUUID();
        done.set(key, keep(await drawLogo(file)));
        named.push({ key, name: file.name });
      } catch {
        failed.push(file.name);
      }
    }
    return { done, failed, named };
  };

  const send = (logos: readonly { teamId: string; blob: Blob }[], after: () => void) => {
    startTransition(async () => {
      let saved = 0;
      for (let start = 0; start < logos.length; start += BATCH) {
        const form = new FormData();
        for (const { teamId, blob } of logos.slice(start, start + BATCH)) {
          form.set(`logo:${teamId}`, blob);
        }
        let result: LogoResult;
        try {
          result = await save(form);
        } catch {
          result = { error: 'Couldn’t save the images. Check your connection and try again.' };
        }
        if ('error' in result) {
          setMessage({ kind: 'error', text: result.error });
          return;
        }
        saved += result.saved;
      }
      setMessage({
        kind: 'success',
        text: saved === 1 ? 'Saved 1 image.' : `Saved ${String(saved)} images.`,
      });
      after();
    });
  };

  const onMany = async (files: readonly File[]) => {
    setMessage(null);
    if (files.length > MAX_LOGO_FILES) {
      setMessage({
        kind: 'error',
        text: `Pick up to ${String(MAX_LOGO_FILES)} files at a time.`,
      });
      return;
    }
    setReading(true);
    const { done, failed, named } = await draw(files);
    setReading(false);
    setDrawn(done);
    setUnreadable(failed);
    setUnit('file');
    setFromBadge(new Set());
    if (named.length === 0) {
      setMessage({ kind: 'error', text: 'None of those files could be read as images.' });
      return;
    }
    setRows(checkRows(named, teams));
  };

  const onSheet = async (file: File) => {
    if (!find) return;
    setMessage(null);
    setFinding(true);
    try {
      const form = new FormData();
      form.set('image', await imageToSend(file));
      let found: FindLogosOutcome;
      try {
        found = await find(form);
      } catch {
        found = {
          status: 'error',
          message: 'Couldn’t read the image. Check your connection and try again.',
        };
      }
      if (found.status === 'error') {
        setMessage({ kind: 'error', text: found.message });
        return;
      }
      const cut = await cutLogos(
        file,
        found.logos.map((logo) => logo.box),
      );
      const done = new Map<string, Drawn>();
      const named: { key: string; name: string }[] = [];
      const badge = new Set<string>();
      found.logos.forEach((logo, index) => {
        const blob = cut[index];
        if (!blob) return;
        const key = crypto.randomUUID();
        done.set(key, keep(blob));
        named.push({ key, name: logo.name });
        if (logo.fromBadge) badge.add(key);
      });
      if (named.length === 0) {
        setMessage({ kind: 'error', text: 'The logos couldn’t be cut out of that image.' });
        return;
      }
      setDrawn(done);
      setUnreadable([]);
      setUnit('logo');
      setFromBadge(badge);
      setRows(checkRows(named, teams));
    } catch {
      setMessage({ kind: 'error', text: `${file.name} couldn’t be read as an image.` });
    } finally {
      setFinding(false);
    }
  };

  const onOne = async (teamId: string, file: File) => {
    setMessage(null);
    setReading(true);
    const { done } = await draw([file]);
    setReading(false);
    const [first] = done.values();
    if (!first) {
      setMessage({ kind: 'error', text: `${file.name} couldn’t be read as an image.` });
      return;
    }
    setPicked({ teamId, image: first });
  };

  const closeCheck = () => {
    setRows(null);
    setDrawn(new Map());
    setUnreadable([]);
  };

  const inputs = (
    <>
      <input
        ref={manyRef}
        className={styles.fileInput}
        type="file"
        accept={ACCEPT}
        multiple
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          event.target.value = '';
          if (files.length > 0) void onMany(files);
        }}
      />
      <input
        ref={oneRef}
        className={styles.fileInput}
        type="file"
        accept={ACCEPT}
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          const [file] = event.target.files ?? [];
          event.target.value = '';
          const teamId = targetRef.current;
          if (file && teamId) void onOne(teamId, file);
        }}
      />
      {find && (
        <input
          ref={sheetRef}
          className={styles.fileInput}
          type="file"
          accept={ACCEPT}
          tabIndex={-1}
          aria-hidden="true"
          onChange={(event) => {
            const [file] = event.target.files ?? [];
            event.target.value = '';
            if (file) void onSheet(file);
          }}
        />
      )}
    </>
  );

  if (rows) {
    const open = rows.filter((row) => row.teamId === '').length;
    const ready = rows
      .filter((row) => row.teamId !== '')
      .flatMap((row) => {
        const image = drawn.get(row.key);
        return image ? [{ teamId: row.teamId, blob: image.blob }] : [];
      });
    return (
      <div className={styles.flow}>
        <div className={styles.heading}>
          <h2 className={styles.title}>Check the images</h2>
          <p className={manage.note}>{checkSummary(rows, unit)}</p>
        </div>
        {open > 0 && (
          <Notice kind="warning" icon="info">
            {open === 1
              ? `1 ${unit} needs you: pick its team, or leave it out.`
              : `${String(open)} ${unit}s need you: pick the team for each one, or leave them out.`}
          </Notice>
        )}
        {unreadable.length > 0 && (
          <Notice kind="info" icon="info">
            {`Couldn’t read ${unreadable.join(', ')}, so ${unreadable.length === 1 ? 'it’s' : 'they’re'} left out.`}
          </Notice>
        )}
        <ul className={manage.list}>
          {rows.map((row) => {
            const badge = statusBadge[row.teamId === '' ? row.status : 'matched'];
            const selectId = `team-${row.key}`;
            const others = teams.filter((team) => !row.candidates.includes(team.id));
            return (
              <li key={row.key} className={styles.checkRow}>
                {/* eslint-disable-next-line @next/next/no-img-element -- a local preview (blob: URL), nothing to optimise */}
                <img
                  className={styles.preview}
                  src={drawn.get(row.key)?.previewUrl}
                  alt=""
                  width={40}
                  height={40}
                />
                <div className={styles.checkText}>
                  <span className={styles.checkLine}>
                    <label htmlFor={selectId} className={styles.fileName} dir="auto">
                      {row.name}
                    </label>
                    <Badge kind={badge.kind} className={styles.badge}>
                      {badge.label}
                    </Badge>
                  </span>
                  <select
                    id={selectId}
                    className={styles.select}
                    value={row.teamId}
                    onChange={(event) => {
                      setRows(pickTeam(rows, row.key, event.target.value));
                    }}
                  >
                    <option value="">{`Leave this ${unit} out`}</option>
                    {row.candidates.length > 0 && row.status !== 'matched' && (
                      <optgroup label="Close matches">
                        {row.candidates.map((id) => (
                          <option key={id} value={id}>
                            {teamName.get(id)}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    <optgroup label="All teams">
                      {(row.status === 'matched' ? teams : others).map((team) => (
                        <option key={team.id} value={team.id}>
                          {team.name}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                  {fromBadge.has(row.key) && (
                    <span className={[manage.note, styles.checkNote].join(' ')}>
                      Named from the badge. Check it’s right.
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        <p className={manage.note}>
          A team that already has an image gets the new one. Teams you don’t pick keep what they
          have.
        </p>
        {message?.kind === 'error' && (
          <Notice kind="danger" live>
            {message.text}
          </Notice>
        )}
        <div className={styles.actions}>
          <Button
            kind="primary"
            fullWidth
            loading={pending}
            disabled={ready.length === 0}
            onClick={() => {
              send(ready, closeCheck);
            }}
          >
            {saveLabel(rows)}
          </Button>
          <Button kind="neutral" fullWidth onClick={closeCheck} disabled={pending}>
            Cancel
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.flow}>
      {inputs}
      <p className={styles.intro}>
        {everyLeague
          ? 'Show an image for each team instead of its shirt, in every league. The images stay for next season, and teams without one keep their shirt.'
          : 'Show an image for each team in this league instead of its shirt. Only players in this league see them, and teams without an image keep their shirt.'}
      </p>

      <div className={styles.upload}>
        <Button
          kind="outline"
          iconStart="image"
          fullWidth
          disabled={finding}
          loading={reading}
          onClick={() => manyRef.current?.click()}
        >
          Upload images
        </Button>
        <p className={manage.note}>
          Pick one file per team, or all of them at once. Name each file after its team, like
          arsenal.png, and they’re matched for you to check.
        </p>
        {find && (
          <>
            <Button
              kind="outline"
              iconStart="image"
              fullWidth
              disabled={reading}
              loading={finding}
              onClick={() => sheetRef.current?.click()}
            >
              Upload one image of all logos
            </Button>
            <p className={manage.note}>
              {finding
                ? 'Finding the logos. This can take a few seconds.'
                : 'One image with every team’s logo. Each logo is cut out and matched for you to check.'}
            </p>
          </>
        )}
      </div>

      {message && (
        <Notice
          kind={message.kind === 'success' ? 'info' : 'danger'}
          icon={message.kind === 'success' ? 'check' : 'info'}
          live
        >
          {message.text}
        </Notice>
      )}

      <section className={manage.section} aria-labelledby="teams">
        {/* The count is in the settings row just above (#239). */}
        <h2 id="teams" className={manage.overline}>
          Teams
        </h2>
        <ul className={manage.list}>
          {teams.map((team) => {
            const waiting = picked?.teamId === team.id ? picked.image : undefined;
            return (
              <li key={team.id} className={styles.teamRow}>
                <Shirt colour={team.colour} logo={waiting?.previewUrl ?? team.logo} />
                <span className={styles.teamText}>
                  <span className={styles.teamName} dir="auto">
                    {team.name}
                  </span>
                  {waiting && <span className={manage.note}>New image, not saved yet</span>}
                </span>
                <span className={styles.teamActions}>
                  {waiting ? (
                    <>
                      <button
                        type="button"
                        className={manage.textButton}
                        disabled={pending}
                        aria-label={`Cancel ${team.name}’s new image`}
                        onClick={() => {
                          setPicked(null);
                        }}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        className={manage.textButton}
                        disabled={pending}
                        aria-label={`Save ${team.name}’s new image`}
                        onClick={() => {
                          send([{ teamId: team.id, blob: waiting.blob }], () => {
                            setPicked(null);
                          });
                        }}
                      >
                        Save
                      </button>
                    </>
                  ) : (
                    <>
                      {team.logo !== undefined && (
                        <button
                          type="button"
                          className={manage.textButton}
                          disabled={pending || picked !== null}
                          aria-label={`Remove ${team.name}’s image`}
                          onClick={() => {
                            setMessage(null);
                            startTransition(() => remove(team.id));
                          }}
                        >
                          Remove
                        </button>
                      )}
                      <button
                        type="button"
                        className={manage.textButton}
                        disabled={pending || reading || picked !== null}
                        aria-label={`${team.logo === undefined ? 'Add' : 'Change'} ${team.name}’s image`}
                        onClick={() => {
                          targetRef.current = team.id;
                          oneRef.current?.click();
                        }}
                      >
                        {team.logo === undefined ? 'Add' : 'Change'}
                      </button>
                    </>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      {withLogo > 0 &&
        (confirmingRemoveAll ? (
          <div className={styles.actions}>
            <p className={manage.note}>
              {`Remove all ${String(withLogo)} images? Every team shows its shirt again.`}
            </p>
            <Button
              kind="secondary"
              fullWidth
              loading={pending}
              onClick={() => {
                setMessage(null);
                startTransition(async () => {
                  await removeAll();
                  setConfirmingRemoveAll(false);
                });
              }}
            >
              Remove all images
            </Button>
            <Button
              kind="neutral"
              fullWidth
              onClick={() => {
                setConfirmingRemoveAll(false);
              }}
            >
              Keep them
            </Button>
          </div>
        ) : (
          <Button
            kind="outline"
            fullWidth
            onClick={() => {
              setConfirmingRemoveAll(true);
            }}
          >
            Remove all images
          </Button>
        ))}
    </div>
  );
}
