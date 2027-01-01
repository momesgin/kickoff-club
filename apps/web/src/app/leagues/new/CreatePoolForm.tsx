'use client';

import {
  Button,
  ChoiceCards,
  FixedRules,
  Icon,
  Notice,
  PoolLogo,
  Sheet,
  StepProgress,
  TextField,
} from '@kickoff/ui';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';

import { defaultLogoLabel, poolLogoDefault } from '../../../lib/pools/pool-logo.ts';
import { PoolLogoField } from '../PoolLogoField.tsx';
import { createPoolAction } from './actions.ts';
import styles from './create.module.css';
import { CreatePoolHeader } from './CreatePoolHeader.tsx';
import { defaultStart, StartField } from './StartField.tsx';

import type { StartChoices } from '../../../lib/pools/start.ts';
import type { CreatePoolState } from './actions.ts';
import type { StartFrom } from './StartField.tsx';
import type { Route } from 'next';

export interface SeasonChoice {
  readonly seasonId: string;
  readonly competitionName: string;
  /** `premier-league`: picks the pool's default logo. */
  readonly competitionSlug: string;
  /** "Matchweek", for "From a matchweek". */
  readonly roundLabel: string;
  /** "2026/27 · 20 teams · 380 matches". */
  readonly detail: string;
  /** When a league for this season can start. */
  readonly start: StartChoices;
}

const STEPS = ['Competition', 'Name and prize', 'Who can join', 'Rules'] as const;

type Visibility = 'private' | 'public';

const failure = (state: CreatePoolState): string => {
  switch (state.status) {
    case 'invalid':
      return state.reason;
    case 'season-closed':
      return 'That season has no rounds left to play. Pick another competition.';
    case 'round-locked':
      return 'Picks for the first round you chose have just locked. Choose a later one.';
    case 'rate-limited':
      return 'You’ve created a few leagues today already. Try again tomorrow.';
    case 'signed-out':
      return 'You’ve been signed out. Sign in again, then create the league.';
  }
};

/**
 * The Create a pool steps (Penpot `phone / create-1` to `create-3`, with Who can join before
 * Rules, #527). Everything stays in the browser until the last step, then one server action
 * checks it all again and creates the pool.
 */
export function CreatePoolForm({
  seasons,
  userName,
}: {
  readonly seasons: readonly SeasonChoice[];
  /** The signed-in player's name, for the avatar in the wide header. */
  readonly userName: string;
}) {
  const [step, setStep] = useState(0);
  const [seasonId, setSeasonId] = useState(seasons[0]?.seasonId);
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState<string>();
  const [description, setDescription] = useState('');
  const [prizeNote, setPrizeNote] = useState('');
  /** Unset until the admin changes it, so another competition starts with its own default. */
  const [chosenStart, setChosenStart] = useState<StartFrom>();
  const [visibility, setVisibility] = useState<Visibility>('private');
  /** The picture the admin picked for the pool's logo, drawn small, and its preview. */
  const [logo, setLogo] = useState<{ readonly blob: Blob; readonly url: string }>();
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  /** Where the player asked to go from the header, while the sheet asks whether to leave. */
  const [leavingTo, setLeavingTo] = useState<string>();
  const router = useRouter();

  const season = seasons.find((candidate) => candidate.seasonId === seasonId);
  const startFrom = chosenStart ?? (season ? defaultStart(season.start) : 'season');
  const competitionSlug = season?.competitionSlug ?? '';

  // Let go of the preview's memory when it changes or the form goes away.
  useEffect(
    () => () => {
      if (logo) URL.revokeObjectURL(logo.url);
    },
    [logo],
  );
  const roundLabel = (season?.roundLabel ?? 'Round').toLocaleLowerCase();
  const last = step === STEPS.length - 1;
  // Nothing to lose until the player moves past the first step or changes something on it.
  const started =
    step > 0 ||
    seasonId !== seasons[0]?.seasonId ||
    name.trim() !== '' ||
    description.trim() !== '' ||
    prizeNote.trim() !== '' ||
    logo !== undefined ||
    visibility !== 'private' ||
    chosenStart !== undefined;

  const next = () => {
    setError(undefined);
    if (step === 1 && name.trim() === '') {
      setNameError('Give the league a name.');
      return;
    }
    if (!last) {
      setStep(step + 1);
      return;
    }
    startTransition(async () => {
      const picture = new FormData();
      if (logo) picture.set('logo', logo.blob);
      const state = await createPoolAction(
        {
          seasonId,
          name,
          description,
          prizeNote,
          startFrom,
          visibility,
        },
        logo ? picture : undefined,
      );
      // Success redirects to the new pool, so only failures come back.
      setError(failure(state));
    });
  };

  return (
    <div className={styles.screen}>
      <CreatePoolHeader userName={userName} onLeave={started ? setLeavingTo : undefined}>
        <StepProgress
          className={styles.progress}
          step={step + 1}
          total={STEPS.length}
          label={STEPS[step] ?? ''}
        />
      </CreatePoolHeader>

      <form
        className={styles.form}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          next();
        }}
      >
        <main className={styles.main}>
          {step === 0 && (
            <>
              <div className={styles.intro}>
                <h2 className={styles.heading}>What will you predict?</h2>
                <p className={styles.lede}>
                  Fixtures, kickoff times and results load automatically.
                </p>
              </div>
              <ChoiceCards
                legend="Competition"
                showLegend={false}
                options={seasons.map((choice) => ({
                  value: choice.seasonId,
                  label: choice.competitionName,
                  description: choice.detail,
                  tile: <PoolLogo fallback={poolLogoDefault(choice.competitionSlug)} />,
                }))}
                value={seasonId}
                onChange={(next) => {
                  setSeasonId(next);
                  setChosenStart(undefined);
                }}
              />
              <div className={styles.comingSoon}>
                <span className={styles.comingSoonTile} aria-hidden="true">
                  <Icon name="trophy" />
                </span>
                <span className={styles.comingSoonText}>
                  <span className={styles.comingSoonLabel}>More leagues</span>
                  <span className={styles.comingSoonNote}>Coming soon</span>
                </span>
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <PoolLogoField
                fallback={poolLogoDefault(competitionSlug)}
                defaultLabel={defaultLogoLabel(competitionSlug, season?.competitionName ?? '')}
                {...(logo && { src: logo.url })}
                onPick={(blob) => {
                  setLogo({ blob, url: URL.createObjectURL(blob) });
                }}
                onRemove={() => {
                  setLogo(undefined);
                }}
              />
              <TextField
                label="League name"
                placeholder="Sunday League"
                hint="Up to 40 characters. Players see this everywhere."
                error={nameError}
                value={name}
                maxLength={40}
                autoComplete="off"
                required
                onChange={(event) => {
                  setName(event.currentTarget.value);
                  setNameError(undefined);
                }}
              />
              <TextField
                label="Short description (optional)"
                placeholder="Friends from the Sunday game"
                value={description}
                maxLength={120}
                autoComplete="off"
                onChange={(event) => {
                  setDescription(event.currentTarget.value);
                }}
              />
              <TextField
                label="Prize note (optional)"
                placeholder="Winner buys the first round"
                hint="Shown on the table. The app doesn’t collect or hold any money."
                value={prizeNote}
                maxLength={120}
                autoComplete="off"
                onChange={(event) => {
                  setPrizeNote(event.currentTarget.value);
                }}
              />
            </>
          )}

          {step === 2 && (
            <>
              <div className={styles.intro}>
                <h2 className={styles.heading}>Who can join?</h2>
                <p className={styles.lede}>You can change this later in Manage.</p>
              </div>
              <ChoiceCards
                legend="Who can join"
                showLegend={false}
                options={[
                  {
                    value: 'private',
                    label: 'Private',
                    description:
                      'Anyone with your invite link or code joins at once. You can turn on approval later, in Settings.',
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
                  People you don’t know will see the league’s name, logo, description and prize
                  note.
                </Notice>
              )}
            </>
          )}

          {step === 3 && (
            <>
              {season && (
                <StartField
                  choices={season.start}
                  roundLabel={season.roundLabel}
                  value={startFrom}
                  onChange={setChosenStart}
                />
              )}
              <section className={styles.section} aria-labelledby="scoring">
                <h2 id="scoring" className={styles.overline}>
                  Scoring and deadlines
                </h2>
                <FixedRules
                  note="Same for every league"
                  rules={[
                    {
                      label: 'Points',
                      value: 'Score picks: 3 for the exact score, 1 for the right result.',
                    },
                    {
                      label: 'Deadline',
                      value: `All picks for a ${roundLabel} lock when its first match kicks off.`,
                    },
                    { label: 'Missed pick', value: 'No pick before the deadline scores 0 points.' },
                    {
                      label: 'Postponed match',
                      value:
                        'Counts when it’s played. Picks made before the original deadline stay locked.',
                    },
                  ]}
                />
              </section>
              <Notice kind="info">
                Rules lock when the league’s first match kicks off, so they can’t change mid-season.
              </Notice>
            </>
          )}

          {error !== undefined && (
            <Notice kind="danger" live>
              {error}
            </Notice>
          )}
        </main>

        <div className={styles.actions}>
          {step > 0 && (
            <Button
              kind="outline"
              className={styles.back}
              disabled={pending}
              onClick={() => {
                setError(undefined);
                setStep(step - 1);
              }}
            >
              Back
            </Button>
          )}
          <Button type="submit" kind="secondary" fullWidth loading={pending}>
            {last ? 'Create league' : `Next: ${(STEPS[step + 1] ?? '').toLocaleLowerCase()}`}
          </Button>
        </div>
      </form>

      <Sheet
        open={leavingTo !== undefined}
        onClose={() => {
          setLeavingTo(undefined);
        }}
        title="Leave without creating the league?"
      >
        <div className={styles.leave}>
          <p className={styles.lede}>What you entered so far won’t be saved.</p>
          <Button
            kind="secondary"
            fullWidth
            onClick={() => {
              if (leavingTo) router.push(leavingTo as Route);
            }}
          >
            Leave
          </Button>
          <Button
            kind="outline"
            fullWidth
            onClick={() => {
              setLeavingTo(undefined);
            }}
          >
            Keep editing
          </Button>
        </div>
      </Sheet>
    </div>
  );
}
