import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { ToolError } from '../loop.ts';
import { defineTool } from './define.ts';

const greet = defineTool({
  name: 'greet',
  description: 'Says hello.',
  input: z.object({ name: z.string().min(1).describe('Who to greet') }),
  run: (input) => Promise.resolve({ hello: input.name }),
});

describe('defineTool (#375)', () => {
  it('turns the zod schema into the JSON schema the model sees', () => {
    expect(greet.inputSchema).toEqual({
      type: 'object',
      properties: { name: { type: 'string', minLength: 1, description: 'Who to greet' } },
      required: ['name'],
      additionalProperties: false,
    });
  });

  it('answers with compact JSON', async () => {
    await expect(greet.run({ name: 'Ana' })).resolves.toBe('{"hello":"Ana"}');
  });

  it('sends bad input back to the model as a ToolError', async () => {
    const answer = greet.run({ name: '' });
    await expect(answer).rejects.toBeInstanceOf(ToolError);
    await expect(answer).rejects.toThrow('That input is not valid.');
  });
});
