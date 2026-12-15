// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { problemsWith } from './check.ts';

import type { EvalResult } from './check.ts';
import type { Proposal } from '@kickoff/pool-actions';

const rename = (from: string, to: string): Proposal => ({
  change: { kind: 'rename_player', membershipId: crypto.randomUUID(), from, to },
  summary: `Rename ${from} to ${to}`,
  rows: [],
});

const result = (values: Partial<EvalResult> = {}): EvalResult => ({
  calls: [],
  proposals: [],
  reason: 'answered',
  ...values,
});

describe('problemsWith', () => {
  it('passes an answer that made the calls, matching only the inputs the case gives', () => {
    const evalCase = { id: 'x', ask: 'x', calls: [{ name: 'fixtures', input: { round: 1 } }] };

    expect(
      problemsWith(evalCase, result({ calls: [{ name: 'fixtures', input: { round: 1, x: 2 } }] })),
    ).toEqual([]);
    expect(
      problemsWith(evalCase, result({ calls: [{ name: 'fixtures', input: { round: 2 } }] })),
    ).toEqual(['It did not call fixtures {"round":1}.']);
  });

  it('needs one of anyOf, and none of never', () => {
    const evalCase = {
      id: 'x',
      ask: 'x',
      anyOf: [{ name: 'standings' }, { name: 'members' }],
      never: ['rename_player'],
    };

    expect(problemsWith(evalCase, result({ calls: [{ name: 'members', input: {} }] }))).toEqual([]);
    expect(
      problemsWith(evalCase, result({ calls: [{ name: 'rename_player', input: {} }] })),
    ).toEqual(['It called none of standings, members.', 'It called rename_player.']);
  });

  it('wants exactly the renames the case lists, in any case and order', () => {
    const evalCase = {
      id: 'x',
      ask: 'x',
      renames: [
        { from: 'Dev', to: 'Devon Smith' },
        { from: 'Eve', to: 'Eve Li' },
      ],
    };

    expect(
      problemsWith(
        evalCase,
        result({ proposals: [rename('Eve', 'Eve Li'), rename('Dev', 'devon smith')] }),
      ),
    ).toEqual([]);
    expect(
      problemsWith(evalCase, result({ proposals: [rename('Dev', 'Devon'), rename('Ben', 'B')] })),
    ).toEqual([
      'It did not propose Dev → Devon Smith, Eve → Eve Li.',
      'It proposed Dev → Devon, Ben → B.',
    ]);
  });

  it('proposes nothing unless the case says so, and must finish its answer', () => {
    expect(
      problemsWith(
        { id: 'x', ask: 'x' },
        result({ proposals: [rename('Ben', 'Benjamin')], reason: 'turn_limit' }),
      ),
    ).toEqual(['It stopped with turn_limit.', 'It proposed Ben → Benjamin.']);
  });
});
