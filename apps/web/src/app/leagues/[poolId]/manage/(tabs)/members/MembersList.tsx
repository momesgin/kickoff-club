'use client';

import { Button, MemberRow, Notice, OptionItem, Sheet, TextField } from '@kickoff/ui';
import { useActionState, useEffect, useRef, useState, useTransition } from 'react';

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

/**
 * One member, with the ⋮ sheet for what the viewer may do: from the bottom on phones, and a
 * dropdown under the button on wide screens, like a league's menu (#681).
 */
function MemberItem({
  poolId,
  member,
  joined,
  onWork,
}: {
  readonly poolId: string;
  readonly member: MemberView;
  /** Who an imported row can merge into. */
  readonly joined: readonly MemberView[];
  /** Called with whether a change worked, and with true when one starts. */
  readonly onWork: (worked: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  // None until the sheet first opens, so a long list doesn't draw a closed sheet for everyone.
  // It starts again on opening, not on closing, so the sheet keeps its content as it leaves.
  const [step, setStep] = useState<Step>();
  const [pending, startTransition] = useTransition();
  const buttonRef = useRef<HTMLButtonElement>(null);

  const close = () => {
    setOpen(false);
  };
  const finish = (work: () => Promise<boolean>) => {
    onWork(true);
    startTransition(async () => {
      onWork(await work());
      close();
    });
  };
  const back = () => {
    setStep({ kind: 'options' });
  };

  return (
    <>
      <MemberRow
        name={member.name}
        meta={member.meta}
        kind={member.kind}
        you={member.you}
        {...(member.actions.length > 0 && {
          optionsRef: buttonRef,
          optionsOpen: open,
          onOptions: () => {
            setStep({ kind: 'options' });
            setOpen(true);
          },
        })}
      />
      {step !== undefined && (
        <Sheet
          open={open}
          onClose={close}
          title={member.name}
          subtitle={
            step.kind === 'merge' ? `Who is ${member.name} on this league now?` : member.summary
          }
          variant="options"
          anchorRef={buttonRef}
          // The row beside the options says who it is; the steps after them say it again.
          hideTitleWhenAnchored={step.kind === 'options'}
        >
          {step.kind === 'options' &&
            member.actions.map((action) => (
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
                  else finish(() => runMemberAction(poolId, member.membershipId, action));
                }}
              />
            ))}

          {step.kind === 'confirm' && (
            <div className={styles.confirm}>
              <p className={styles.note}>{confirmNote(step.action, member)}</p>
              <Button
                kind="secondary"
                fullWidth
                loading={pending}
                onClick={() => {
                  finish(() => runMemberAction(poolId, member.membershipId, step.action));
                }}
              >
                {`${options[step.action].confirm ?? ''} ${member.name}`.trim()}
              </Button>
              <Button kind="outline" fullWidth disabled={pending} onClick={back}>
                Back
              </Button>
            </div>
          )}

          {step.kind === 'merge' && (
            <>
              {joined.map((into) => (
                <OptionItem
                  key={into.membershipId}
                  label={into.you ? `${into.name} (you)` : into.name}
                  description={into.meta}
                  onClick={() => {
                    setStep({ kind: 'merge-confirm', into });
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

          {step.kind === 'merge-confirm' && (
            <div className={styles.confirm}>
              <p className={styles.note}>
                {`${member.startingPoints > 0 ? `${member.name}’s ${String(member.startingPoints)} starting points move to ${step.into.name}, and the table is worked out again.` : `${step.into.name} keeps their own starting points.`} ${member.name}’s row goes.`}
              </p>
              <Button
                kind="secondary"
                fullWidth
                loading={pending}
                onClick={() => {
                  finish(() =>
                    mergePlaceholderAction(poolId, member.membershipId, step.into.membershipId),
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

          {step.kind === 'rename' && (
            <RenameForm poolId={poolId} member={member} onDone={close} onBack={back} />
          )}

          {step.kind === 'starting-points' && (
            <StartingPointsForm poolId={poolId} member={member} onDone={close} onBack={back} />
          )}

          {step.kind === 'total-points' && (
            <TotalPointsForm poolId={poolId} member={member} onDone={close} onBack={back} />
          )}
        </Sheet>
      )}
    </>
  );
}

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
  const [failed, setFailed] = useState(false);

  // Imported rows merge into someone who signed up and still plays, the admin included.
  const joined = members.filter(
    (member) => member.kind !== 'placeholder' && member.kind !== 'left',
  );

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
            <MemberItem
              poolId={poolId}
              member={member}
              joined={joined}
              onWork={(worked) => {
                setFailed(!worked);
              }}
            />
          </li>
        ))}
      </ul>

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
