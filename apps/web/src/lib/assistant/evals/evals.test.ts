// @vitest-environment node
import { existsSync } from 'node:fs';

import { createAnthropicModel, runAgent } from '@kickoff/agent';
import { createTestDatabase } from '@kickoff/db/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  ASSISTANT_MODEL,
  assistantTools,
  MAX_OUTPUT_TOKENS,
  MAX_TURNS,
  systemPrompt,
} from '../ask.ts';
import { evalCases } from './cases.ts';
import { problemsWith } from './check.ts';
import { EVAL_NOW, seedEvalPool } from './pool.ts';
import { fingerprint, readRecording, recorder, replay, writeRecording } from './recording.ts';

import type { EvalCase } from './cases.ts';
import type { EvalResult } from './check.ts';
import type { EvalPool } from './pool.ts';
import type { ModelAdapter } from '@kickoff/agent';
import type { DatabaseConnection } from '@kickoff/db';
import type { Proposal } from '@kickoff/pool-actions';

/**
 * The assistant's evals (#397). `replay`, the default, answers each ask from its recording, so
 * it runs in CI with no API key. `record` asks the real model and saves its replies; `live` asks
 * it without saving. Both need ANTHROPIC_API_KEY in the root .env.
 */
const mode = process.env.ASSISTANT_EVALS ?? 'replay';
const RECORD_COMMAND = 'pnpm --filter @kickoff/web eval:record';

const realModel = (): ModelAdapter => {
  if (existsSync('../../.env')) process.loadEnvFile('../../.env');
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error('Add ANTHROPIC_API_KEY to .env to run the evals against the model.');
  return createAnthropicModel({ apiKey, model: ASSISTANT_MODEL });
};

describe(`assistant evals (${mode})`, () => {
  let connection: DatabaseConnection;
  let pool: EvalPool;

  beforeAll(async () => {
    connection = await createTestDatabase();
    pool = await seedEvalPool(connection.db);
  });

  afterAll(async () => {
    await connection.close();
  });

  const run = async (evalCase: EvalCase): Promise<EvalResult> => {
    const proposals: Proposal[] = [];
    const tools = await assistantTools(
      { db: connection.db, userId: pool.adminId, poolId: pool.poolId, now: () => EVAL_NOW },
      (proposal) => {
        proposals.push(proposal);
        return Promise.resolve();
      },
    );
    const system = systemPrompt(EVAL_NOW);
    const print = fingerprint(system, tools, evalCase.ask);

    let model: ModelAdapter;
    let recording: ReturnType<typeof recorder> | undefined;
    if (mode === 'replay') {
      const saved = readRecording(evalCase.id);
      if (saved?.fingerprint !== print || saved.model !== ASSISTANT_MODEL) {
        throw new Error(
          `${saved ? 'The recording is out of date' : 'There is no recording'} for ` +
            `${evalCase.id}. Run ${RECORD_COMMAND}.`,
        );
      }
      model = replay(saved);
    } else {
      model = realModel();
      if (mode === 'record') {
        recording = recorder(model);
        model = recording.model;
      }
    }

    const calls: EvalResult['calls'][number][] = [];
    let reason: EvalResult['reason'] = 'turn_limit';
    for await (const event of runAgent({
      model,
      system,
      tools,
      messages: [{ role: 'user', content: [{ type: 'text', text: evalCase.ask }] }],
      maxTurns: MAX_TURNS,
      maxOutputTokens: MAX_OUTPUT_TOKENS,
    })) {
      if (event.type === 'tool_call') calls.push({ name: event.name, input: event.input });
      if (event.type === 'done') reason = event.reason;
    }

    if (recording) {
      writeRecording({
        case: evalCase.id,
        model: ASSISTANT_MODEL,
        fingerprint: print,
        turns: recording.turns,
      });
    }
    return { calls, proposals, reason };
  };

  it.each(evalCases.map((evalCase) => [evalCase.id, evalCase] as const))(
    '%s',
    async (_id, evalCase) => {
      expect(problemsWith(evalCase, await run(evalCase))).toEqual([]);
    },
    60_000,
  );
});
