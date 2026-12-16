import { describe, expect, it } from 'vitest';

import { applyEvent, emptyConversation, readEvents, startAsk, updateCard } from './conversation.ts';

import type { AssistantEvent } from '../../../../../lib/assistant/ask.ts';
import type { Conversation } from './conversation.ts';
import type { Proposal } from '@kickoff/pool-actions';

const proposal: Proposal = {
  change: { kind: 'rename_player', membershipId: crypto.randomUUID(), from: 'Dev', to: 'Devon' },
  summary: 'Rename Dev to Devon',
  rows: [{ label: 'Name', before: 'Dev', after: 'Devon' }],
};

const play = (conversation: Conversation, events: readonly AssistantEvent[]) =>
  events.reduce(applyEvent, conversation);

describe('the assistant conversation', () => {
  it('shows an ask, its steps, a card and the answer, then keeps the conversation', () => {
    const { conversation, messages } = startAsk(emptyConversation, 'Rename Dev to Devon');
    expect(conversation.busy).toBe(true);
    expect(messages).toEqual([
      { role: 'user', content: [{ type: 'text', text: 'Rename Dev to Devon' }] },
    ]);

    const after = play(conversation, [
      { type: 'tool_call', id: 'c1', name: 'rename_player', input: {} },
      { type: 'proposal', proposal },
      { type: 'tool_result', callId: 'c1', name: 'rename_player', content: '{}', isError: false },
      { type: 'text', text: 'I proposed ' },
      { type: 'text', text: 'the rename.' },
      {
        type: 'done',
        reason: 'answered',
        usage: { inputTokens: 1, outputTokens: 1 },
        messages: [...messages, { role: 'assistant', content: [{ type: 'text', text: 'Hi' }] }],
      },
    ]);

    expect(after.items.map((item) => item.kind)).toEqual(['ask', 'step', 'card', 'reply']);
    expect(after.items[1]).toMatchObject({ status: 'done' });
    expect(after.items[3]).toMatchObject({ text: 'I proposed the rename.' });
    expect(after.messages).toHaveLength(2);
    expect(after.busy).toBe(false);
  });

  it('says why an ask stopped early', () => {
    const { conversation } = startAsk(emptyConversation, 'Hi');
    const usage = { inputTokens: 0, outputTokens: 0 };

    const capped = applyEvent(conversation, {
      type: 'done',
      reason: 'budget',
      usage,
      messages: [],
    });

    expect(capped.items.at(-1)).toMatchObject({
      kind: 'notice',
      text: 'This league has used its assistant budget for the month.',
    });
  });

  it('tells the model with the next ask what the admin did on each card', () => {
    const asked = play(startAsk(emptyConversation, 'Rename Dev').conversation, [
      { type: 'proposal', proposal },
    ]);
    const card = asked.items.find((item) => item.kind === 'card');
    if (!card) throw new Error('No card.');

    const approved = updateCard(asked, card.id, { status: 'saved', undo: proposal.change });
    const next = startAsk(approved, 'Thanks');

    expect(next.messages.at(-1)).toEqual({
      role: 'user',
      content: [{ type: 'text', text: '(Approved: Rename Dev to Devon)\n\nThanks' }],
    });
    expect(next.conversation.notes).toEqual([]);
  });

  it('reads events split across chunks', async () => {
    const lines = '{"type":"text","text":"Hel"}\n{"type":"text","text":"lo"}\n';
    const encoder = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode(lines.slice(0, 20)));
        controller.enqueue(encoder.encode(lines.slice(20)));
        controller.close();
      },
    });

    const events: AssistantEvent[] = [];
    for await (const event of readEvents(body)) events.push(event);

    expect(events).toEqual([
      { type: 'text', text: 'Hel' },
      { type: 'text', text: 'lo' },
    ]);
  });
});
