import { light, space } from '@kickoff/tokens';

import { Block, EmailDocument } from '../layout.tsx';
import { seasonRecapLines } from '../season-recap.ts';
import { base, darkCss, px } from '../styles.ts';

import type { SeasonLeaders, SeasonStanding } from '../season-recap.ts';
import type { CSSProperties } from 'react';

export interface PoolDeletedProps {
  readonly poolName: string;
  /** The admin who deleted it; null when the reader did. */
  readonly deletedBy: string | null;
  /** "matchweek", from the competition. */
  readonly roundWord: string;
  /** Null when no round had been revealed with the reader in it. */
  readonly standing: SeasonStanding | null;
  /** First place on the last table, left out when the reader is one of them. */
  readonly leaders: SeasonLeaders | null;
  /** Your pools. */
  readonly poolsUrl: string;
}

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

export const poolDeletedFooter =
  'You got this email because you played in this league. Your other leagues and your account stay as they are.';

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
  const recap = seasonRecapLines(props);
  return (
    <EmailDocument
      preview={lead}
      css={darkCss}
      bodyClassName="kc-page"
      bodyStyle={s.page}
      width={480}
      appLink={props.poolsUrl}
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
            Open your leagues
          </a>
        </p>
      </Block>
      <p className="kc-muted" style={s.footer}>
        {poolDeletedFooter}
      </p>
    </EmailDocument>
  );
}
