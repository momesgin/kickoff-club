import type { AssistantEvent } from '../../../../../lib/assistant/ask.ts';
import type { Message } from '@kickoff/agent';
import type { Change, Proposal } from '@kickoff/pool-actions';

/** What one tool call reads as on the sheet while it runs and once it's done. */
const stepLabels: Readonly<Record<string, readonly [running: string, done: string]>> = {
  pool_rules: ['Reading the league’s rules', 'Read the league’s rules'],
  fixtures: ['Looking up the fixtures', 'Looked up the fixtures'],
  standings: ['Reading the table', 'Read the table'],
  everyones_picks: ['Reading everyone’s picks', 'Read everyone’s picks'],
  members: ['Reading the members', 'Read the members'],
  rename_player: ['Working out the rename', 'Worked out the rename'],
};

export const stepLabel = (name: string, status: Step['status']): string => {
  const [running, done] = stepLabels[name] ?? [`Using ${name}`, `Used ${name}`];
  return status === 'running' ? running : status === 'done' ? done : `${running} didn’t work`;
};

export interface Step {
  readonly kind: 'step';
  readonly callId: string;
  readonly name: string;
  readonly status: 'running' | 'done' | 'failed';
}

export interface Card {
  readonly kind: 'card';
  readonly id: string;
  readonly proposal: Proposal;
  readonly status: 'waiting' | 'saved' | 'rejected' | 'undone';
  /** Approve or Undo is on its way to the server. */
  readonly pending?: boolean;
  /** Set once saved: the change Undo applies. */
  readonly undo?: Change;
  /** Why the last Approve or Undo didn't go through. */
  readonly problem?: string;
}

/** One thing on the sheet, in order. */
export type Item =
  | { readonly kind: 'ask'; readonly id: string; readonly text: string }
  | { readonly kind: 'reply'; readonly id: string; readonly text: string }
  | Step
  | Card
  | { readonly kind: 'notice'; readonly id: string; readonly text: string };

export interface Conversation {
  readonly items: readonly Item[];
  /** What goes to the route with the next ask, as `done` last sent it. */
  readonly messages: readonly Message[];
  /** What the admin did on cards since the last ask, told to the model with the next one. */
  readonly notes: readonly string[];
  readonly busy: boolean;
}

export const emptyConversation: Conversation = { items: [], messages: [], notes: [], busy: false };

let nextId = 0;
const newId = () => `item-${String((nextId += 1))}`;

/** Adds the admin's ask, and the messages to send for it. */
export const startAsk = (
  conversation: Conversation,
  text: string,
): { conversation: Conversation; messages: Message[] } => {
  const note = conversation.notes.map((line) => `(${line})`).join(' ');
  const ask: Message = {
    role: 'user',
    content: [{ type: 'text', text: note ? `${note}\n\n${text}` : text }],
  };
  return {
    conversation: {
      ...conversation,
      items: [...conversation.items, { kind: 'ask', id: newId(), text }],
      notes: [],
      busy: true,
    },
    messages: [...conversation.messages, ask],
  };
};

const doneNotices: Readonly<Record<string, string>> = {
  turn_limit: 'I stopped after a few steps. Ask again to carry on.',
  budget: 'This league has used its assistant budget for the month.',
  max_tokens: 'My answer was too long and got cut off.',
  refusal: 'I can’t help with that.',
};

const notice = (text: string): Item => ({ kind: 'notice', id: newId(), text });

/** Adds one streamed event to the sheet. */
export const applyEvent = (conversation: Conversation, event: AssistantEvent): Conversation => {
  const { items } = conversation;
  switch (event.type) {
    case 'text': {
      const last = items.at(-1);
      const merged =
        last?.kind === 'reply'
          ? [...items.slice(0, -1), { ...last, text: last.text + event.text }]
          : [...items, { kind: 'reply' as const, id: newId(), text: event.text }];
      return { ...conversation, items: merged };
    }
    case 'tool_call':
      return {
        ...conversation,
        items: [...items, { kind: 'step', callId: event.id, name: event.name, status: 'running' }],
      };
    case 'tool_result':
      return {
        ...conversation,
        items: items.map((item) =>
          item.kind === 'step' && item.callId === event.callId
            ? { ...item, status: event.isError ? 'failed' : 'done' }
            : item,
        ),
      };
    case 'proposal':
      return {
        ...conversation,
        items: [
          ...items,
          { kind: 'card', id: newId(), proposal: event.proposal, status: 'waiting' },
        ],
      };
    case 'done': {
      const text = doneNotices[event.reason];
      return {
        ...conversation,
        items: text ? [...items, notice(text)] : items,
        messages: event.messages,
        busy: false,
      };
    }
    case 'error':
      return { ...conversation, items: [...items, notice(event.message)], busy: false };
  }
};

/** Ends an ask that the route turned down, or that broke off, with what went wrong. */
export const failAsk = (conversation: Conversation, message: string): Conversation => ({
  ...conversation,
  items: [...conversation.items, notice(message)],
  busy: false,
});

const notes: Partial<Record<Card['status'], string>> = {
  saved: 'Approved',
  rejected: 'Rejected',
  undone: 'Undid',
};

/** Changes one card, and notes what the admin did, for the model to hear with the next ask. */
export const updateCard = (
  conversation: Conversation,
  id: string,
  change: Partial<Pick<Card, 'status' | 'pending' | 'undo' | 'problem'>>,
): Conversation => {
  const card = conversation.items.find((item) => item.kind === 'card' && item.id === id);
  if (card?.kind !== 'card') return conversation;
  const verb = change.status && notes[change.status];
  return {
    ...conversation,
    items: conversation.items.map((item) =>
      item === card ? { ...card, problem: undefined, ...change } : item,
    ),
    notes: verb ? [...conversation.notes, `${verb}: ${card.proposal.summary}`] : conversation.notes,
  };
};

/** The events in an NDJSON stream, one JSON object per line, as they arrive. */
export async function* readEvents(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<AssistantEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffered = '';
  for (let read = await reader.read(); !read.done; read = await reader.read()) {
    buffered += decoder.decode(read.value, { stream: true });
    const lines = buffered.split('\n');
    buffered = lines.pop() ?? '';
    for (const line of lines) if (line.trim()) yield JSON.parse(line) as AssistantEvent;
  }
  if (buffered.trim()) yield JSON.parse(buffered) as AssistantEvent;
}
