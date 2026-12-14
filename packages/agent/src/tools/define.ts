import { z } from 'zod';

import { ToolError } from '../loop.ts';

import type { AgentTool } from '../loop.ts';

/**
 * An agent tool from a zod schema. The schema becomes the JSON schema the model sees, and checks
 * the model's input before `run`, so `run` gets typed input. Bad input goes back to the model as
 * a ToolError it can fix. The answer is compact JSON, since every token is paid for.
 */
export const defineTool = <Input extends z.ZodType>(tool: {
  readonly name: string;
  readonly description: string;
  readonly input: Input;
  readonly run: (input: z.output<Input>, signal?: AbortSignal) => Promise<unknown>;
}): AgentTool => {
  const { $schema: _, ...inputSchema } = z.toJSONSchema(tool.input);
  return {
    name: tool.name,
    description: tool.description,
    inputSchema,
    run: async (raw, signal) => {
      const parsed = tool.input.safeParse(raw);
      if (!parsed.success) {
        throw new ToolError(`That input is not valid. ${z.prettifyError(parsed.error)}`);
      }
      return JSON.stringify(await tool.run(parsed.data, signal));
    },
  };
};
