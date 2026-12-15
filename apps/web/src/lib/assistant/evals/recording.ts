import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createScriptedModel } from '@kickoff/agent';

import type { AgentTool, ModelAdapter, ScriptedTurn } from '@kickoff/agent';

/** A real model's replies to one eval, saved so CI can replay them without an API key. */
export interface Recording {
  readonly case: string;
  readonly model: string;
  /** What the model was sent. A different one means the replies are out of date. */
  readonly fingerprint: string;
  readonly turns: readonly ScriptedTurn[];
}

const folder = join(dirname(fileURLToPath(import.meta.url)), 'recordings');
const fileFor = (id: string) => join(folder, `${id}.json`);

/**
 * A hash of everything the model is told for an ask: the instructions, the tools and the ask.
 * Changing any of them can change what the model does, so it needs a new recording.
 */
export const fingerprint = (system: string, tools: readonly AgentTool[], ask: string): string =>
  createHash('sha256')
    .update(
      JSON.stringify({
        system,
        tools: tools.map(({ name, description, inputSchema }) => ({
          name,
          description,
          inputSchema,
        })),
        ask,
      }),
    )
    .digest('hex')
    .slice(0, 16);

export const readRecording = (id: string): Recording | undefined =>
  existsSync(fileFor(id))
    ? (JSON.parse(readFileSync(fileFor(id), 'utf8')) as Recording)
    : undefined;

export const writeRecording = (recording: Recording): void => {
  mkdirSync(folder, { recursive: true });
  writeFileSync(fileFor(recording.case), `${JSON.stringify(recording, null, 2)}\n`);
};

/** A model that answers from a recording. */
export const replay = (recording: Recording): ModelAdapter => ({
  ...createScriptedModel(recording.turns),
  model: recording.model,
});

/** Wraps a real model and keeps each of its replies as a scripted turn. */
export const recorder = (model: ModelAdapter): { model: ModelAdapter; turns: ScriptedTurn[] } => {
  const turns: ScriptedTurn[] = [];
  return {
    turns,
    model: {
      ...model,
      async *stream(request, signal) {
        let text = '';
        const toolCalls: { id: string; name: string; input: unknown }[] = [];
        for await (const event of model.stream(request, signal)) {
          if (event.type === 'text') text += event.text;
          if (event.type === 'tool_call') {
            const { id, name, input } = event;
            toolCalls.push({ id, name, input });
          }
          if (event.type === 'done') {
            turns.push({
              ...(text && { text }),
              ...(toolCalls.length > 0 && { toolCalls }),
              stopReason: event.stopReason,
              usage: event.usage,
            });
          }
          yield event;
        }
      },
    },
  };
};
