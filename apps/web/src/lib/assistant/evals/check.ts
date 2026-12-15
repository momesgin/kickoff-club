import type { EvalCase, ExpectedCall } from './cases.ts';
import type { AgentStopReason } from '@kickoff/agent';
import type { Proposal } from '@kickoff/pool-actions';

/** What one ask did: the tools it called, the renames it proposed and why it stopped. */
export interface EvalResult {
  readonly calls: readonly { readonly name: string; readonly input: unknown }[];
  readonly proposals: readonly Proposal[];
  readonly reason: AgentStopReason;
}

const same = (expected: unknown, actual: unknown): boolean =>
  typeof expected === 'string' && typeof actual === 'string'
    ? expected.trim().toLowerCase() === actual.trim().toLowerCase()
    : expected === actual;

const matches = (expected: ExpectedCall, actual: EvalResult['calls'][number]): boolean => {
  if (expected.name !== actual.name) return false;
  const input = (actual.input ?? {}) as Record<string, unknown>;
  return Object.entries(expected.input ?? {}).every(([key, value]) => same(value, input[key]));
};

const describe = (call: ExpectedCall) =>
  call.input ? `${call.name} ${JSON.stringify(call.input)}` : call.name;

/** Everything the result got wrong for its case. An empty list means it passed. */
export const problemsWith = (evalCase: EvalCase, result: EvalResult): string[] => {
  const problems: string[] = [];
  if (result.reason !== 'answered') problems.push(`It stopped with ${result.reason}.`);
  for (const call of evalCase.calls ?? []) {
    if (!result.calls.some((actual) => matches(call, actual))) {
      problems.push(`It did not call ${describe(call)}.`);
    }
  }
  const anyOf = evalCase.anyOf ?? [];
  if (anyOf.length > 0 && !anyOf.some((call) => result.calls.some((a) => matches(call, a)))) {
    problems.push(`It called none of ${anyOf.map(describe).join(', ')}.`);
  }
  for (const name of evalCase.never ?? []) {
    if (result.calls.some((call) => call.name === name)) problems.push(`It called ${name}.`);
  }

  const proposed = result.proposals.map(({ change }) => `${change.from} → ${change.to}`);
  const expected = (evalCase.renames ?? []).map(({ from, to }) => `${from} → ${to}`);
  const missing = expected.filter((rename) => !proposed.some((p) => same(rename, p)));
  const extra = proposed.filter((rename) => !expected.some((e) => same(e, rename)));
  if (missing.length > 0) problems.push(`It did not propose ${missing.join(', ')}.`);
  if (extra.length > 0) problems.push(`It proposed ${extra.join(', ')}.`);
  return problems;
};
