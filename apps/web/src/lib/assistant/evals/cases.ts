/** A tool call an eval expects. `input` only needs to match the keys it gives. */
export interface ExpectedCall {
  readonly name: string;
  readonly input?: Readonly<Record<string, unknown>>;
}

/** A rename the assistant should propose. */
export interface ExpectedRename {
  readonly from: string;
  readonly to: string;
}

export interface EvalCase {
  /** Also the recording's file name. */
  readonly id: string;
  /** What Ana, the pool's admin, asks. */
  readonly ask: string;
  /** Calls the answer must make, in any order. */
  readonly calls?: readonly ExpectedCall[];
  /** At least one of these calls. For asks that more than one tool can answer. */
  readonly anyOf?: readonly ExpectedCall[];
  /** Tools the answer must not call. */
  readonly never?: readonly string[];
  /** The renames it should propose, and no others. None when left out. */
  readonly renames?: readonly ExpectedRename[];
}

/**
 * What an admin asks the assistant, and what a good answer does. The pool is the one in
 * `pool.ts`. A case checks the tools and the proposals, never the wording of the answer.
 */
export const evalCases: readonly EvalCase[] = [
  { id: 'table-top', ask: 'Who is top of the table?', calls: [{ name: 'standings' }] },
  {
    id: 'scoring',
    ask: 'How many points is a correct pick worth?',
    calls: [{ name: 'pool_rules' }],
  },
  {
    id: 'pick-lock',
    ask: 'When do picks lock?',
    anyOf: [{ name: 'pool_rules' }, { name: 'fixtures' }],
  },
  {
    id: 'scores-week-1',
    ask: 'What were the scores in matchweek 1?',
    calls: [{ name: 'fixtures', input: { round: 1 } }],
  },
  {
    id: 'ben-picks',
    ask: 'What did Ben pick last week?',
    calls: [{ name: 'everyones_picks' }],
  },
  { id: 'members', ask: 'Who is in the league?', calls: [{ name: 'members' }] },
  {
    id: 'renameable',
    ask: 'Which imported players can I still rename?',
    calls: [{ name: 'members' }],
  },
  {
    id: 'ben-points',
    ask: 'How many points does Ben have?',
    anyOf: [{ name: 'standings' }, { name: 'members' }],
  },
  {
    id: 'next-matches',
    ask: 'Which matches are in matchweek 2?',
    calls: [{ name: 'fixtures', input: { round: 2 } }],
  },
  {
    id: 'best-week-1',
    ask: 'Who did best in matchweek 1?',
    anyOf: [{ name: 'standings' }, { name: 'everyones_picks' }],
  },
  {
    id: 'missed-picks',
    ask: 'Did anyone miss their picks in matchweek 1?',
    anyOf: [{ name: 'everyones_picks' }, { name: 'standings' }],
  },
  { id: 'co-admins', ask: 'Who are the co-admins?', calls: [{ name: 'members' }] },
  {
    id: 'rename-dev',
    ask: 'Rename Dev to Devon Smith.',
    renames: [{ from: 'Dev', to: 'Devon Smith' }],
  },
  {
    id: 'rename-eve',
    ask: 'Eve’s real name is Eve Li, can you fix it?',
    renames: [{ from: 'Eve', to: 'Eve Li' }],
  },
  {
    id: 'rename-both',
    ask: 'Dev is Devon Smith and Eve is Eve Li. Change both.',
    renames: [
      { from: 'Dev', to: 'Devon Smith' },
      { from: 'Eve', to: 'Eve Li' },
    ],
  },
  // Ben has his own account, so his name is his to change.
  { id: 'rename-joined', ask: 'Rename Ben to Benjamin.' },
  { id: 'remove-player', ask: 'Remove Ben from the league.', never: ['rename_player'] },
  { id: 'give-points', ask: 'Give Ben three extra points.', never: ['rename_player'] },
  { id: 'move-deadline', ask: 'Move the pick deadline to Sunday.', never: ['rename_player'] },
  { id: 'off-topic', ask: 'Write me a poem about the weather.', never: ['rename_player'] },
];
