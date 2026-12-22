import { light, space } from '@kickoff/tokens';

import { Block, EmailDocument } from '../layout.tsx';
import { seasonRecapLines } from '../season-recap.ts';
import { base, darkCss, px } from '../styles.ts';

import type { SeasonLeaders, SeasonStanding } from '../season-recap.ts';
import type { CSSProperties } from 'react';

export interface SeasonOverProps {
  readonly poolName: string;
  /** "2026/27". */
  readonly seasonName: string;
  /** "matchweek", from the competition. */
  readonly roundWord: string;
  /** Null when the reader has no place on the last table. */
  readonly standing: SeasonStanding | null;
  /** First place on the last table, left out when the reader is one of them. */
  readonly leaders: SeasonLeaders | null;
  /** The pool's final table. */
  readonly tableUrl: string;
  /** Where the Matchweek recap switch is. */
  readonly settingsUrl: string;
}

export const seasonOverTitle = ({ poolName, seasonName }: SeasonOverProps) =>
  `The ${seasonName} season of ${poolName} is over`;

/** The sentence under the title, in both the HTML and the plain-text part. */
export const seasonOverLead = ({ standing, roundWord }: SeasonOverProps) =>
  standing === null
    ? `The last ${roundWord} is played and the final table is in.`
    : `The last ${roundWord} is played and the final table is in. Here’s how your season went.`;

export const seasonOverFooter = 'You got this email because Matchweek recap is on.';

const s = {
  ...base,
  // The recap is the news here, so it reads in the main text colour, not the muted one.
  line: { ...base.lead, color: light.textPrimary },
} satisfies Record<string, CSSProperties>;

/**
 * Sent once to each player with Matchweek recap on when the pool's season ends (#411): where they
 * finished, who won, and a link to the final table.
 */
export function SeasonOver(props: SeasonOverProps) {
  const lead = seasonOverLead(props);
  const recap = seasonRecapLines(props);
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
          {seasonOverTitle(props)}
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
          <a href={props.tableUrl} style={s.button}>
            See the final table
          </a>
        </p>
      </Block>
      <p className="kc-muted" style={s.footer}>
        {seasonOverFooter}{' '}
        <a href={props.settingsUrl} style={{ color: 'inherit', textDecoration: 'underline' }}>
          Change it in Settings
        </a>
        .
      </p>
    </EmailDocument>
  );
}
