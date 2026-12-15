import { light, space } from '@kickoff/tokens';

import { Block, EmailDocument } from '../layout.tsx';
import { base, darkCss, px } from '../styles.ts';

import type { CSSProperties } from 'react';

/** Where the reader ended on the pool's last revealed table. */
export interface DeletedPoolStanding {
  /** "3rd". */
  readonly place: string;
  /** Another player had the same place. */
  readonly shared: boolean;
  readonly tableSize: number;
  readonly points: number;
  readonly correct: number;
  /** Every pick that counted: correct, wrong and missed. */
  readonly picks: number;
  readonly rounds: number;
}

export interface PoolDeletedProps {
  readonly poolName: string;
  /** The admin who deleted it; null when the reader did. */
  readonly deletedBy: string | null;
  /** "matchweek", from the competition. */
  readonly roundWord: string;
  /** Null when no round had been revealed with the reader in it. */
  readonly standing: DeletedPoolStanding | null;
  /** First place on the last table, left out when the reader is one of them. */
  readonly leaders: { readonly names: readonly string[]; readonly points: number } | null;
  /** Your pools. */
  readonly poolsUrl: string;
}

const plural = (count: number, word: string) =>
  `${String(count)} ${count === 1 ? word : `${word}s`}`;

/** "Sara", "Sara and Kim", "Sara, Kim and Ali". */
const joinNames = (names: readonly string[]) =>
  names.length <= 1
    ? (names[0] ?? '')
    : `${names.slice(0, -1).join(', ')} and ${names.at(-1) ?? ''}`;

export const poolDeletedTitle = ({ poolName, deletedBy }: PoolDeletedProps) =>
  deletedBy === null ? `You deleted ${poolName}` : `${poolName} was deleted`;

/** The sentence under the title, in both the HTML and the plain-text part. */
export const poolDeletedLead = ({ poolName, deletedBy, standing, roundWord }: PoolDeletedProps) => {
  const what =
    deletedBy === null
      ? `${poolName} is gone from Kickoff Club for every player.`
      : `${deletedBy} deleted ${poolName}, so it’s gone from Kickoff Club for every player.`;
  const next =
    standing === null
      ? `No ${roundWord} had been revealed yet, so there’s no table to share.`
      : 'Here’s how your season went.';
  return `${what} ${next}`;
};

/** The recap, one sentence a line. Empty before the first reveal. */
export const poolDeletedRecap = ({ standing, leaders, roundWord }: PoolDeletedProps) => {
  if (standing === null) return [];
  const lines = [
    `You finished ${standing.shared ? 'joint ' : ''}${standing.place} of ${String(standing.tableSize)} with ${plural(standing.points, 'point')}.`,
    `You got ${String(standing.correct)} of ${plural(standing.picks, 'pick')} right over ${plural(standing.rounds, roundWord)}.`,
  ];
  if (leaders !== null && leaders.names.length > 0) {
    lines.push(
      leaders.names.length === 1
        ? `${joinNames(leaders.names)} finished first with ${plural(leaders.points, 'point')}.`
        : `${joinNames(leaders.names)} shared first place with ${plural(leaders.points, 'point')}.`,
    );
  }
  return lines;
};

export const poolDeletedFooter =
  'You got this email because you played in this pool. Your other pools and your account stay as they are.';

const s = {
  ...base,
  // The recap is the news here, so it reads in the main text colour, not the muted one.
  line: { ...base.lead, color: light.textPrimary },
} satisfies Record<string, CSSProperties>;

/**
 * Sent to every player when the admin deletes a pool (#404): who deleted it and, since the table
 * goes with the pool, how the reader's season ended. Sent once, so it has no settings link.
 */
export function PoolDeleted(props: PoolDeletedProps) {
  const lead = poolDeletedLead(props);
  const recap = poolDeletedRecap(props);
  return (
    <EmailDocument
      preview={lead}
      css={darkCss}
      bodyClassName="kc-page"
      bodyStyle={s.page}
      width={480}
    >
      <Block style={s.header}>
        <p style={s.brand}>Kickoff Club</p>
      </Block>
      <Block className="kc-card" style={s.card}>
        <p className="kc-text" style={s.title}>
          {poolDeletedTitle(props)}
        </p>
        <p className="kc-muted" style={s.lead}>
          {lead}
        </p>
        {recap.map((line) => (
          <p key={line} className="kc-text" style={s.line}>
            {line}
          </p>
        ))}
        <p style={{ margin: `${px(space['20'])} 0 0` }}>
          <a href={props.poolsUrl} style={s.button}>
            Open your pools
          </a>
        </p>
      </Block>
      <p className="kc-muted" style={s.footer}>
        {poolDeletedFooter}
      </p>
    </EmailDocument>
  );
}
