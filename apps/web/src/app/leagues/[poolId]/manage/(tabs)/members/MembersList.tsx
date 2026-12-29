'use client';

import { Button, MemberRow, Notice, OptionItem, Sheet, TextField } from '@kickoff/ui';
import { useActionState, useEffect, useState, useTransition } from 'react';

import { maxNameLength } from '../../../../../../lib/auth/session.ts';
import { maxStartingPoints } from '../../../../../../lib/pools/members.ts';
import styles from '../../manage.module.css';
import {
  addPlaceholderAction,
  mergePlaceholderAction,
  renamePlaceholderAction,
  runMemberAction,
  setStartingPointsAction,
  setTotalPointsAction,
} from './actions.ts';

import type { MemberAction, MemberView } from '../../../../../../lib/pools/members.ts';
import type { FormState } from './actions.ts';

const options: Record<
  MemberAction,
  { label: string; description: string; danger?: boolean; confirm?: string }
> = {
  'starting-points': {
    label: 'Set starting points',
    description: 'Their points from before the app. Added to their total on the table.',
  },
  'total-points': {
    label: 'Change points',
    description: 'Set their total on the table. Later matchweeks add to it.',
  },
  'make-co-admin': {
    label: 'Make co-admin',
    description: 'They can invite, remove and remind players. They never see picks early.',
  },
  'remove-co-admin': {
    label: 'Remove co-admin role',
    description: 'They stay in the league as a player.',
  },
  'make-admin': {
    label: 'Hand over admin',
    description: 'They run the league from now on. You stay on as a co-admin.',
    confirm: 'Hand over',
  },
  remove: {
    label: 'Remove from league',
    description: 'Past points stay on the table, marked “left”. They can ask to join again.',
    danger: true,
    confirm: 'Remove',
  },
  merge: {
    label: 'Merge with a player who joined',
    description: 'Their starting points move to that player.',
  },
  rename: {
    label: 'Rename',
    description: 'Only changes the name on the table.',
  },
  delete: {
    label: 'Delete',
    description: 'Their starting points go for good.',
    danger: true,
    confirm: 'Delete',
  },
};

/** Where the ⋮ sheet is: the options, a confirm step, or the merge and rename steps. */
type Step =
  | { readonly kind: 'options' }
  | { readonly kind: 'confirm'; readonly action: MemberAction }
  | { readonly kind: 'merge' }
  | { readonly kind: 'merge-confirm'; readonly into: MemberView }
  | { readonly kind: 'rename' }
  | { readonly kind: 'starting-points' }
  | { readonly kind: 'total-points' };

const confirmNote = (action: MemberAction, member: MemberView) => {
  const { name } = member;
  if (action === 'make-admin')
    return `${name} becomes the admin and you a co-admin. Only they can hand it back.`;
  if (action === 'delete')
    return `${name} and their starting points are deleted, and the table is worked out again. This can’t be undone.`;
  return `${name} leaves the league. Their past points stay on the table.`;
};

/** The members with a ⋮ sheet each for what the viewer may do (Penpot `phone / manage-member-menu`). */
export function MembersList({
  poolId,
  members,
  canAddPlaceholder = false,
  pointsNote = null,
}: {
  readonly poolId: string;
  readonly members: readonly MemberView[];
  /** The admin can add a player who isn't on the app yet, until the first round locks (#443). */
  readonly canAddPlaceholder?: boolean;
  /** Says how points can change, while they can. */
  readonly pointsNote?: string | null;
}) {
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<MemberView | null>(null);
  const [step, setStep] = useState<Step>({ kind: 'options' });
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  // Imported rows merge into someone who signed up and still plays, the admin included.
  const joined = members.filter(
    (member) => member.kind !== 'placeholder' && member.kind !== 'left',
  );

  const close = () => {
    setOpen(null);
    setStep({ kind: 'options' });
  };
  const finish = (work: () => Promise<boolean>) => {
    setFailed(false);
    startTransition(async () => {
      setFailed(!(await work()));
      close();
    });
  };
  const back = () => {
    setStep({ kind: 'options' });
  };

  let subtitle = open?.summary ?? '';
  if (open && step.kind === 'merge') subtitle = `Who is ${open.name} on this league now?`;

  return (
    <>
      {failed && (
        <Notice kind="danger" live>
          That didn’t work: the member may have changed in the meantime. The list is up to date now.
        </Notice>
      )}
      <ul className={styles.list} aria-label="Players">
        {members.map((member) => (
          <li key={member.membershipId}>
            <MemberRow
              name={member.name}
              meta={member.meta}
              kind={member.kind}
              you={member.you}
              {...(member.actions.length > 0 && {
                onOptions: () => {
                  setOpen(member);
                },
              })}
            />
          </li>
        ))}
      </ul>
      <Sheet
        open={open !== null}
        onClose={close}
        title={open?.name ?? ''}
        subtitle={subtitle}
        variant="options"
      >
        {open &&
          step.kind === 'options' &&
          open.actions.map((action) => (
            <OptionItem
              key={action}
              label={options[action].label}
              description={options[action].description}
              kind={options[action].danger ? 'danger' : 'default'}
              onClick={() => {
                if (
                  action === 'merge' ||
                  action === 'rename' ||
                  action === 'starting-points' ||
                  action === 'total-points'
                )
                  setStep({ kind: action });
                else if (options[action].confirm) setStep({ kind: 'confirm', action });
                else finish(() => runMemberAction(poolId, open.membershipId, action));
              }}
            />
          ))}

        {open && step.kind === 'confirm' && (
          <div className={styles.confirm}>
            <p className={styles.note}>{confirmNote(step.action, open)}</p>
            <Button
              kind="secondary"
              fullWidth
              loading={pending}
              onClick={() => {
                finish(() => runMemberAction(poolId, open.membershipId, step.action));
              }}
            >
              {`${options[step.action].confirm ?? ''} ${open.name}`.trim()}
            </Button>
            <Button kind="outline" fullWidth disabled={pending} onClick={back}>
              Back
            </Button>
          </div>
        )}

        {open && step.kind === 'merge' && (
          <>
            {joined.map((member) => (
              <OptionItem
                key={member.membershipId}
                label={member.you ? `${member.name} (you)` : member.name}
                description={member.meta}
                onClick={() => {
                  setStep({ kind: 'merge-confirm', into: member });
                }}
              />
            ))}
            <div className={styles.confirm}>
              <Button kind="outline" fullWidth onClick={back}>
                Back
              </Button>
            </div>
          </>
        )}

        {open && step.kind === 'merge-confirm' && (
          <div className={styles.confirm}>
            <p className={styles.note}>
              {`${open.startingPoints > 0 ? `${open.name}’s ${String(open.startingPoints)} starting points move to ${step.into.name}, and the table is worked out again.` : `${step.into.name} keeps their own starting points.`} ${open.name}’s row goes.`}
            </p>
            <Button
              kind="secondary"
              fullWidth
              loading={pending}
              onClick={() => {
                finish(() =>
                  mergePlaceholderAction(poolId, open.membershipId, step.into.membershipId),
                );
              }}
            >
              {`Merge into ${step.into.name}`}
            </Button>
            <Button kind="outline" fullWidth disabled={pending} onClick={back}>
              Back
            </Button>
          </div>
        )}

        {open && step.kind === 'rename' && (
          <RenameForm
            key={open.membershipId}
            poolId={poolId}
            member={open}
            onDone={close}
            onBack={back}
          />
        )}

        {open && step.kind === 'starting-points' && (
          <StartingPointsForm
            key={open.membershipId}
            poolId={poolId}
            member={open}
            onDone={close}
            onBack={back}
          />
        )}

        {open && step.kind === 'total-points' && (
          <TotalPointsForm
            key={open.membershipId}
            poolId={poolId}
            member={open}
            onDone={close}
            onBack={back}
          />
        )}
      </Sheet>

      {canAddPlaceholder && (
        <>
          <Sheet
            open={adding}
            onClose={() => {
              setAdding(false);
            }}
            title="Add a player not on the app yet"
            subtitle="They show on the table with their starting points. When they join, merge them into their account."
            variant="options"
          >
            {adding && (
              <AddPlaceholderForm
                poolId={poolId}
                onDone={() => {
                  setAdding(false);
                }}
              />
            )}
          </Sheet>
          <Button
            kind="outline"
            fullWidth
            iconStart="plus"
            onClick={() => {
              setAdding(true);
            }}
          >
            Add a player not on the app yet
          </Button>
        </>
      )}
      {pointsNote !== null && <p className={styles.note}>{pointsNote}</p>}
    </>
  );
}

/** Closes the sheet once its form is saved. */
const useDoneEffect = (state: FormState, onDone: () => void) => {
  const done = state !== null && 'done' in state;
  useEffect(() => {
    if (done) onDone();
  }, [done, onDone]);
};

const errorOf = (state: FormState) =>
  state !== null && 'error' in state ? state.error : undefined;

function StartingPointsForm({
  poolId,
  member,
  onDone,
  onBack,
}: {
  readonly poolId: string;
  readonly member: MemberView;
  readonly onDone: () => void;
  readonly onBack: () => void;
}) {
  const [state, action, pending] = useActionState(
    setStartingPointsAction.bind(null, poolId, member.membershipId),
    null,
  );
  useDoneEffect(state, onDone);

  return (
    <form action={action} className={styles.confirm}>
      <TextField
        label="Starting points"
        name="points"
        type="number"
        inputMode="numeric"
        min={0}
        max={maxStartingPoints}
        step={1}
        defaultValue={member.startingPoints}
        required
        hint="Their total before the first round on the app. Everyone sees this change on the Table."
        error={errorOf(state)}
        focusOnMount
      />
      <Button type="submit" kind="secondary" fullWidth loading={pending}>
        Save
      </Button>
      <Button kind="outline" fullWidth disabled={pending} onClick={onBack}>
        Back
      </Button>
    </form>
  );
}

function TotalPointsForm({
  poolId,
  member,
  onDone,
  onBack,
}: {
  readonly poolId: string;
  readonly member: MemberView;
  readonly onDone: () => void;
  readonly onBack: () => void;
}) {
  const [state, action, pending] = useActionState(
    setTotalPointsAction.bind(null, poolId, member.membershipId),
    null,
  );
  useDoneEffect(state, onDone);

  return (
    <form action={action} className={styles.confirm}>
      <TextField
        label="Total points"
        name="points"
        type="number"
        inputMode="numeric"
        min={0}
        max={maxStartingPoints}
        step={1}
        defaultValue={member.totalPoints}
        required
        hint={`${
          member.countedPoints > 0
            ? `Includes ${String(member.countedPoints)} from their picks in the app. `
            : ''
        }Everyone sees this change on the Table.`}
        error={errorOf(state)}
        focusOnMount
      />
      <Button type="submit" kind="secondary" fullWidth loading={pending}>
        Save
      </Button>
      <Button kind="outline" fullWidth disabled={pending} onClick={onBack}>
        Back
      </Button>
    </form>
  );
}

function AddPlaceholderForm({
  poolId,
  onDone,
}: {
  readonly poolId: string;
  readonly onDone: () => void;
}) {
  const [state, action, pending] = useActionState(addPlaceholderAction.bind(null, poolId), null);
  useDoneEffect(state, onDone);
  const error = errorOf(state);

  return (
    <form action={action} className={styles.confirm}>
      <TextField
        label="Name on the table"
        name="name"
        required
        maxLength={maxNameLength}
        autoComplete="off"
        dir="auto"
        focusOnMount
      />
      <TextField
        label="Starting points"
        name="points"
        type="number"
        inputMode="numeric"
        min={0}
        max={maxStartingPoints}
        step={1}
        defaultValue={0}
        required
      />
      {error !== undefined && (
        <Notice kind="danger" live>
          {error}
        </Notice>
      )}
      <Button type="submit" kind="secondary" fullWidth loading={pending}>
        Add player
      </Button>
      <Button kind="outline" fullWidth disabled={pending} onClick={onDone}>
        Cancel
      </Button>
    </form>
  );
}

function RenameForm({
  poolId,
  member,
  onDone,
  onBack,
}: {
  readonly poolId: string;
  readonly member: MemberView;
  readonly onDone: () => void;
  readonly onBack: () => void;
}) {
  const [state, action, pending] = useActionState(
    renamePlaceholderAction.bind(null, poolId, member.membershipId),
    null,
  );
  useDoneEffect(state, onDone);

  return (
    <form action={action} className={styles.confirm}>
      <TextField
        label="Name on the table"
        name="name"
        defaultValue={member.name}
        required
        maxLength={maxNameLength}
        autoComplete="off"
        dir="auto"
        error={state !== null && 'error' in state ? state.error : undefined}
        focusOnMount
      />
      <Button type="submit" kind="secondary" fullWidth loading={pending}>
        Save
      </Button>
      <Button kind="outline" fullWidth disabled={pending} onClick={onBack}>
        Back
      </Button>
    </form>
  );
}
