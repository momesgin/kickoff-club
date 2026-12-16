import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { AssistantPanel } from './AssistantPanel.tsx';

import type { AssistantEvent } from '../../../../../lib/assistant/ask.ts';
import type { ApplyResult } from './AssistantPanel.tsx';
import type { Proposal } from '@kickoff/pool-actions';

// jsdom has <dialog> but not showModal/close; these only toggle `open`.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
  // jsdom has no matchMedia: answer like a phone, with no fine pointer.
  window.matchMedia = (query: string) => ({ matches: false, media: query }) as MediaQueryList;
});

afterEach(cleanup);

const change = {
  kind: 'rename_player' as const,
  membershipId: '00000000-0000-4000-8000-000000000001',
  from: 'Dev',
  to: 'Devon',
};
const proposal: Proposal = {
  change,
  summary: 'Rename Dev to Devon',
  rows: [{ label: 'Name', before: 'Dev', after: 'Devon' }],
};

const streamOf = (events: readonly AssistantEvent[]) =>
  new Response(events.map((event) => `${JSON.stringify(event)}\n`).join(''), {
    headers: { 'content-type': 'application/x-ndjson' },
  });

const renameStream = () =>
  streamOf([
    { type: 'tool_call', id: 'c1', name: 'rename_player', input: {} },
    { type: 'proposal', proposal },
    { type: 'tool_result', callId: 'c1', name: 'rename_player', content: '{}', isError: false },
    { type: 'text', text: 'Approve the card to rename Dev.' },
    {
      type: 'done',
      reason: 'answered',
      usage: { inputTokens: 1, outputTokens: 1 },
      messages: [],
    },
  ]);

const setUp = (send: () => Promise<Response>, apply = vi.fn<() => Promise<ApplyResult>>()) => {
  render(
    <AssistantPanel
      poolId="pool-1"
      poolName="Emad league"
      open
      onClose={() => undefined}
      apply={apply}
      send={send}
    />,
  );
  const panel = within(screen.getByRole('dialog', { name: 'League assistant' }));
  const ask = (text: string) => {
    fireEvent.change(panel.getByRole('textbox', { name: 'Ask the assistant' }), {
      target: { value: text },
    });
    fireEvent.click(panel.getByRole('button', { name: 'Send' }));
  };
  return { panel, ask, apply };
};

describe('AssistantPanel', () => {
  it('starts with what it does and a few asks to try', () => {
    const { panel } = setUp(() => Promise.resolve(renameStream()));

    expect(panel.getByText('Emad league')).toBeTruthy();
    expect(panel.getByText(/nothing is saved until you approve it/)).toBeTruthy();
    expect(panel.getByRole('button', { name: 'Who’s top of the table?' })).toBeTruthy();
  });

  it('shows each step and a card, and Approve then Undo apply the change', async () => {
    const apply = vi
      .fn<() => Promise<ApplyResult>>()
      .mockResolvedValueOnce({ ok: true, undo: { ...change, from: 'Devon', to: 'Dev' } })
      .mockResolvedValueOnce({ ok: true, undo: change });
    const { panel, ask } = setUp(() => Promise.resolve(renameStream()), apply);

    ask('Rename Dev to Devon');

    const card = within(await panel.findByRole('region', { name: 'Rename Dev to Devon' }));
    expect(panel.getByText('Worked out the rename')).toBeTruthy();
    expect(card.getByText('Name')).toBeTruthy();
    expect(await panel.findByText('Approve the card to rename Dev.')).toBeTruthy();

    fireEvent.click(card.getByRole('button', { name: 'Approve' }));
    fireEvent.click(await panel.findByRole('button', { name: 'Undo' }));

    expect(await panel.findByText('Undone:')).toBeTruthy();
    expect(apply.mock.calls).toEqual([
      ['pool-1', change],
      ['pool-1', { ...change, from: 'Devon', to: 'Dev' }],
    ]);
  });

  it('keeps the card when Approve fails, with the reason', async () => {
    const apply = vi.fn<() => Promise<ApplyResult>>().mockResolvedValue({
      ok: false,
      message: 'That player has changed in the meantime.',
    });
    const { panel, ask } = setUp(() => Promise.resolve(renameStream()), apply);

    ask('Rename Dev to Devon');
    const card = within(await panel.findByRole('region', { name: 'Rename Dev to Devon' }));
    fireEvent.click(card.getByRole('button', { name: 'Approve' }));

    expect((await card.findByRole('alert')).textContent).toBe(
      'That player has changed in the meantime.',
    );
    expect(card.getByRole('button', { name: 'Approve' })).toBeTruthy();
  });

  it('writes nothing on Reject', async () => {
    const { panel, ask, apply } = setUp(() => Promise.resolve(renameStream()));

    ask('Rename Dev to Devon');
    const card = within(await panel.findByRole('region', { name: 'Rename Dev to Devon' }));
    fireEvent.click(card.getByRole('button', { name: 'Reject' }));

    expect(await panel.findByText('Rejected:')).toBeTruthy();
    expect(apply).not.toHaveBeenCalled();
  });

  it('shows why the route turned an ask down', async () => {
    const tooMany = Response.json(
      { error: 'Too many asks. Try again in an hour.' },
      { status: 429 },
    );
    const { panel, ask } = setUp(() => Promise.resolve(tooMany));

    ask('Hi');

    expect(await panel.findByText('Too many asks. Try again in an hour.')).toBeTruthy();
  });

  it('sits above the phone keyboard and fits in what is still visible', () => {
    const viewport = Object.assign(new EventTarget(), { height: 800, offsetTop: 0 });
    vi.stubGlobal('visualViewport', viewport);
    vi.stubGlobal('innerHeight', 800);
    setUp(() => Promise.resolve(renameStream()));
    const dialog = screen.getByRole('dialog');
    expect(dialog.hasAttribute('data-keyboard')).toBe(false);

    viewport.height = 450;
    viewport.dispatchEvent(new Event('resize'));
    expect(dialog.style.getPropertyValue('--keyboard')).toBe('350px');
    expect(dialog.style.getPropertyValue('--visible')).toBe('450px');
    expect(dialog.hasAttribute('data-keyboard')).toBe(true);
    vi.unstubAllGlobals();
  });
});
