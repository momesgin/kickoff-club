'use client';

import { Button, Icon, TextField } from '@kickoff/ui';
import { useEffect, useEffectEvent, useId, useRef, useState } from 'react';

import styles from './assistant.module.css';
import {
  applyEvent,
  emptyConversation,
  failAsk,
  readEvents,
  startAsk,
  stepLabel,
  updateCard,
} from './conversation.ts';

import type { Card, Conversation, Item } from './conversation.ts';
import type { Message } from '@kickoff/agent';
import type { Change } from '@kickoff/pool-actions';

export type ApplyResult = { ok: true; undo: Change } | { ok: false; message: string };

export interface AssistantPanelProps {
  readonly poolId: string;
  readonly poolName: string;
  readonly open: boolean;
  readonly onClose: () => void;
  /** Applies a card's change or its undo: the server action. */
  readonly apply: (poolId: string, change: unknown) => Promise<ApplyResult>;
  /** Sends the conversation to the assistant route. Tests pass their own. */
  readonly send?: (messages: readonly Message[], signal: AbortSignal) => Promise<Response>;
}

/** Asks that work with today's tools, to start from. */
export const SUGGESTIONS = [
  'Who’s top of the table?',
  'How does scoring work here?',
  'Which imported players can I rename?',
  'Has anyone left the league?',
] as const;

const STOPPED = 'The assistant stopped. Try again.';
const OFFLINE = 'I couldn’t reach the assistant. Check your connection and try again.';

const sendToRoute =
  (poolId: string) =>
  (messages: readonly Message[], signal: AbortSignal): Promise<Response> =>
    fetch(`/api/pools/${poolId}/assistant`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages }),
      signal,
    });

const errorOf = async (response: Response): Promise<string> => {
  const body: unknown = await response.json().catch(() => null);
  return typeof body === 'object' &&
    body !== null &&
    'error' in body &&
    typeof body.error === 'string'
    ? body.error
    : STOPPED;
};

/**
 * The pool assistant (#370), opened from Manage. The admin asks in plain words; each tool step
 * shows as it runs, and each change waits on a card with its before and after until Approve.
 * After Approve the card keeps an Undo. A full-height sheet on phones and a side panel on wide
 * screens, on the native modal `<dialog>`.
 */
export function AssistantPanel({
  poolId,
  poolName,
  open,
  onClose,
  apply,
  send,
}: AssistantPanelProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const titleId = useId();
  const [conversation, setConversation] = useState<Conversation>(emptyConversation);
  const [text, setText] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      // Straight into the ask box with a mouse or trackpad. On a phone that would open the
      // keyboard over the suggestions, so the dialog keeps its own first focus there.
      if (matchMedia('(pointer: fine)').matches) inputRef.current?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // A phone's keyboard covers the bottom of the screen without resizing the page, so the sheet
  // follows the part that is still visible: it sits right above the keyboard and fits above it.
  useEffect(() => {
    const dialog = dialogRef.current;
    const viewport = window.visualViewport;
    if (!open || !dialog || !viewport) return;
    const fit = () => {
      const covered = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
      dialog.style.setProperty('--keyboard', `${String(covered)}px`);
      dialog.style.setProperty('--visible', `${String(viewport.height)}px`);
      dialog.toggleAttribute('data-keyboard', covered > 0);
    };
    fit();
    viewport.addEventListener('resize', fit);
    viewport.addEventListener('scroll', fit);
    return () => {
      viewport.removeEventListener('resize', fit);
      viewport.removeEventListener('scroll', fit);
      dialog.style.removeProperty('--keyboard');
      dialog.style.removeProperty('--visible');
      dialog.removeAttribute('data-keyboard');
    };
  }, [open]);

  // Every way of closing goes through `onClose`, like the shared Sheet: Escape, other close
  // requests (the Android back gesture), and a tap on the backdrop. The dialog element itself only
  // gets clicks on its backdrop, as its content fills it.
  const requestClose = useEffectEvent(() => {
    onClose();
  });
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onCancel = (event: Event) => {
      event.preventDefault();
      requestClose();
    };
    const onClick = (event: MouseEvent) => {
      if (event.target === dialog) requestClose();
    };
    dialog.addEventListener('cancel', onCancel);
    dialog.addEventListener('click', onClick);
    return () => {
      dialog.removeEventListener('cancel', onCancel);
      dialog.removeEventListener('click', onClick);
    };
  }, []);

  // An ask still running when the page goes away is stopped, so it doesn't spend for nothing.
  useEffect(() => () => abortRef.current?.abort(), []);

  // Keep the newest step in view as the answer comes in.
  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [conversation.items]);

  const ask = async (question: string) => {
    const trimmed = question.trim();
    if (!trimmed || conversation.busy) return;
    const started = startAsk(conversation, trimmed);
    setConversation(started.conversation);
    setText('');
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const response = await (send ?? sendToRoute(poolId))(started.messages, controller.signal);
      if (!response.ok || !response.body) {
        const message = await errorOf(response);
        setConversation((current) => failAsk(current, message));
        return;
      }
      for await (const event of readEvents(response.body)) {
        setConversation((current) => applyEvent(current, event));
      }
      // A stream that ends without `done` broke off on the way.
      setConversation((current) => (current.busy ? failAsk(current, STOPPED) : current));
    } catch {
      if (!controller.signal.aborted) setConversation((current) => failAsk(current, OFFLINE));
    }
  };

  const change = async (card: Card, undo: boolean) => {
    const target = undo ? card.undo : card.proposal.change;
    setConversation((current) => updateCard(current, card.id, { pending: true }));
    let result: ApplyResult;
    try {
      result = await apply(poolId, target);
    } catch {
      result = { ok: false, message: 'That didn’t save. Try again.' };
    }
    setConversation((current) =>
      updateCard(
        current,
        card.id,
        !result.ok
          ? { pending: false, problem: result.message }
          : undo
            ? { pending: false, status: 'undone' }
            : { pending: false, status: 'saved', undo: result.undo },
      ),
    );
  };

  const reject = (card: Card) => {
    setConversation((current) => updateCard(current, card.id, { status: 'rejected' }));
  };

  const { items, busy } = conversation;
  const waiting = busy && items.at(-1)?.kind === 'ask';

  return (
    <dialog
      ref={dialogRef}
      className={styles.panel}
      aria-labelledby={titleId}
      // A close the browser makes itself still tells the owner.
      onClose={() => {
        if (open) onClose();
      }}
    >
      <div className={styles.frame}>
        <header className={styles.header}>
          <div>
            <h2 id={titleId} className={styles.title}>
              League assistant
            </h2>
            <p className={styles.subtitle}>{poolName}</p>
          </div>
          <button type="button" className={styles.close} aria-label="Close" onClick={onClose}>
            <Icon name="close" />
          </button>
        </header>

        <div ref={logRef} className={styles.log} role="log" aria-live="polite">
          {items.length === 0 ? (
            <>
              <p className={styles.intro}>
                Tell me what to change in this league. I’ll show you each change first, and nothing
                is saved until you approve it.
              </p>
              <ul className={styles.suggestions}>
                {SUGGESTIONS.map((suggestion) => (
                  <li key={suggestion}>
                    <button
                      type="button"
                      className={styles.suggestion}
                      onClick={() => void ask(suggestion)}
                    >
                      {suggestion}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            items.map((item) => (
              <ItemView
                key={item.kind === 'step' ? item.callId : item.id}
                item={item}
                onApprove={(card) => void change(card, false)}
                onReject={reject}
                onUndo={(card) => void change(card, true)}
              />
            ))
          )}
          {waiting && <p className={styles.thinking}>Working on it…</p>}
        </div>

        <form
          className={styles.composer}
          onSubmit={(event) => {
            event.preventDefault();
            void ask(text);
          }}
        >
          <TextField
            ref={inputRef}
            className={styles.field}
            label="Ask the assistant"
            hideLabel
            placeholder="Ask for a change…"
            value={text}
            maxLength={2000}
            onChange={(event) => {
              setText(event.target.value);
            }}
          />
          <Button
            type="submit"
            className={styles.send}
            iconStart="arrow-right"
            aria-label="Send"
            disabled={busy || !text.trim()}
          >
            {null}
          </Button>
        </form>
      </div>
    </dialog>
  );
}

function ItemView({
  item,
  onApprove,
  onReject,
  onUndo,
}: {
  readonly item: Item;
  readonly onApprove: (card: Card) => void;
  readonly onReject: (card: Card) => void;
  readonly onUndo: (card: Card) => void;
}) {
  switch (item.kind) {
    case 'ask':
      return <p className={styles.ask}>{item.text}</p>;
    case 'reply':
      return <p className={styles.reply}>{item.text}</p>;
    case 'notice':
      return <p className={styles.notice}>{item.text}</p>;
    case 'step':
      return (
        <p className={styles.step} data-status={item.status}>
          {item.status === 'running' ? (
            <span className={styles.dot} aria-hidden="true" />
          ) : (
            <Icon name={item.status === 'done' ? 'check' : 'close'} />
          )}
          {stepLabel(item.name, item.status)}
        </p>
      );
    case 'card':
      return <CardView card={item} onApprove={onApprove} onReject={onReject} onUndo={onUndo} />;
  }
}

function CardView({
  card,
  onApprove,
  onReject,
  onUndo,
}: {
  readonly card: Card;
  readonly onApprove: (card: Card) => void;
  readonly onReject: (card: Card) => void;
  readonly onUndo: (card: Card) => void;
}) {
  const { proposal, status, pending = false, problem } = card;
  if (status !== 'waiting') {
    const done = { saved: 'Saved', rejected: 'Rejected', undone: 'Undone' }[status];
    return (
      <div className={styles.outcome} data-status={status}>
        {status === 'saved' && <Icon name="check" />}
        <p className={styles.outcomeText}>
          <span className={styles.outcomeLabel}>{done}:</span> {proposal.summary}
        </p>
        {status === 'saved' && (
          <button
            type="button"
            className={styles.undo}
            disabled={pending}
            onClick={() => {
              onUndo(card);
            }}
          >
            Undo
          </button>
        )}
        {problem && (
          <p className={styles.problem} role="alert">
            {problem}
          </p>
        )}
      </div>
    );
  }
  return (
    <section className={styles.card} aria-label={proposal.summary}>
      <h3 className={styles.cardTitle}>{proposal.summary}</h3>
      <dl className={styles.rows}>
        {proposal.rows.map((row) => (
          <div key={row.label} className={styles.row}>
            <dt>{row.label}</dt>
            <dd>
              {row.before} <span aria-label="to">→</span> <strong>{row.after}</strong>
            </dd>
          </div>
        ))}
      </dl>
      {problem && (
        <p className={styles.problem} role="alert">
          {problem}
        </p>
      )}
      <div className={styles.actions}>
        <Button
          kind="outline"
          disabled={pending}
          onClick={() => {
            onReject(card);
          }}
        >
          Reject
        </Button>
        <Button
          disabled={pending}
          onClick={() => {
            onApprove(card);
          }}
        >
          {pending ? 'Saving…' : 'Approve'}
        </Button>
      </div>
    </section>
  );
}
