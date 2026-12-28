import { space } from '@kickoff/tokens';

import { Block, EmailDocument } from '../layout.tsx';
import { base, darkCss, px } from '../styles.ts';

export interface NewSeasonProps {
  /** The admin who started the new season. */
  readonly adminName: string;
  readonly poolName: string;
  /** "2027/28". */
  readonly seasonName: string;
  /** The new pool's My picks. */
  readonly poolUrl: string;
  /** The new pool's Leave pool page (#438). */
  readonly leaveUrl: string;
}

export const newSeasonTitle = ({ poolName, seasonName }: NewSeasonProps) =>
  `${poolName} is back for ${seasonName}`;

/** The sentence under the title, in both the HTML and the plain-text part. */
export const newSeasonLead = ({ adminName, poolName, seasonName }: NewSeasonProps) =>
  `${adminName} started the ${seasonName} season of ${poolName}, and you’re in. Picks, points and the table start fresh.`;

export const newSeasonLeaveQuestion = 'Not playing this season?';
export const newSeasonLeaveLink = 'Leave the league';

export const newSeasonFooter = ({ poolName }: NewSeasonProps) =>
  `You got this email because you played in ${poolName} last season.`;

/**
 * Sent once to each player carried over when the admin starts the next season of a finished pool
 * (#413). It's sent once per pool, so it has no settings link.
 */
export function NewSeason(props: NewSeasonProps) {
  const lead = newSeasonLead(props);
  return (
    <EmailDocument
      preview={lead}
      css={darkCss}
      bodyClassName="kc-page"
      bodyStyle={base.page}
      width={480}
      appLink={props.poolUrl}
    >
      <Block style={base.header}>
        <p style={base.brand}>Kickoff Club</p>
      </Block>
      <Block className="kc-card" style={base.card}>
        <p className="kc-text" style={base.title}>
          {newSeasonTitle(props)}
        </p>
        <p className="kc-muted" style={base.lead}>
          {lead}
        </p>
        <p style={{ margin: `${px(space['20'])} 0 0` }}>
          <a href={props.poolUrl} style={base.button}>
            {`Open ${props.poolName}`}
          </a>
        </p>
        <p className="kc-muted" style={{ ...base.lead, margin: `${px(space['20'])} 0 0` }}>
          {`${newSeasonLeaveQuestion} `}
          <a href={props.leaveUrl} style={{ color: 'inherit', textDecoration: 'underline' }}>
            {newSeasonLeaveLink}
          </a>
          .
        </p>
      </Block>
      <p className="kc-muted" style={base.footer}>
        {newSeasonFooter(props)}
      </p>
    </EmailDocument>
  );
}
