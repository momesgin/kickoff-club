import { space } from '@kickoff/tokens';

import { Block, EmailDocument } from '../layout.tsx';
import { countPicked, MatchLine } from '../pick-receipt/PickReceipt.tsx';
import { base, darkCss, px } from '../styles.ts';

import type { ReceiptGroup } from '../pick-receipt/PickReceipt.tsx';
import type { CSSProperties } from 'react';

export interface PicksOpenProps {
  readonly poolName: string;
  /** "Matchweek 15". */
  readonly roundTitle: string;
  /**
   * The player's own picks, when receipts are on. Every pick is open by now, so these name a side
   * (or no pick), never "sealed".
   */
  readonly groups?: readonly ReceiptGroup[];
  /** Whether reveal alerts are on: the email then leads with everyone's picks being open. */
  readonly revealAlert: boolean;
  /** The round on the Results page. */
  readonly resultsUrl: string;
  /** Where these emails are turned off. */
  readonly settingsUrl: string;
}

const s = {
  ...base,
  groupLabel: {
    ...base.lead,
    margin: `${px(space['20'])} 0 ${px(space['8'])}`,
    fontWeight: 600,
    letterSpacing: '0.06em',
    textTransform: 'uppercase',
  },
} satisfies Record<string, CSSProperties>;

/** The sentence under the title, in both the HTML and the plain-text part. */
export const picksOpenLead = ({ poolName, roundTitle, groups }: PicksOpenProps): string => {
  if (groups === undefined) return `Everyone’s ${roundTitle} picks in ${poolName} are open.`;
  const { picked, total } = countPicked(groups);
  return `Everyone’s ${roundTitle} picks in ${poolName} are open. You picked ${String(picked)} of ${String(total)}:`;
};

/** Why this email came, and where to stop it. */
export const picksOpenFooter = ({ groups, revealAlert }: PicksOpenProps): string => {
  const settings =
    groups !== undefined && revealAlert
      ? 'pick receipts and reveal alerts are'
      : groups !== undefined
        ? 'pick receipts are'
        : 'reveal alerts are';
  return `You get this email when picks open because ${settings} on.`;
};

/**
 * The "picks are open" email (#39), sent once per round when the deadline passes and every pick
 * opens. With receipts on it lists the player's own picks; with reveal alerts on it says everyone
 * else's are open too. Either way it links to the round's results.
 */
export function PicksOpen(props: PicksOpenProps) {
  const { roundTitle, groups, resultsUrl, settingsUrl } = props;
  const lead = picksOpenLead(props);

  return (
    <EmailDocument
      preview={lead}
      css={darkCss}
      bodyClassName="kc-page"
      bodyStyle={s.page}
      width={480}
      appLink={resultsUrl}
    >
      <Block style={s.header}>
        <p style={s.brand}>Kickoff Club</p>
      </Block>
      <Block className="kc-card" style={s.card}>
        <p className="kc-text" style={s.title}>
          {roundTitle} picks are open
        </p>
        <p className="kc-muted" style={s.lead}>
          {lead}
        </p>
        {groups?.map((group) => (
          <div key={group.label}>
            <p className="kc-muted" style={s.groupLabel}>
              {group.label}
            </p>
            {group.matches.map((match) => (
              <MatchLine key={`${match.home}-${match.away}`} match={match} />
            ))}
          </div>
        ))}
        <p style={{ margin: `${px(space['20'])} 0 0` }}>
          <a href={resultsUrl} style={s.button}>
            See everyone’s picks
          </a>
        </p>
      </Block>
      <p className="kc-muted" style={s.footer}>
        {picksOpenFooter(props)}{' '}
        <a href={settingsUrl} style={{ color: 'inherit', textDecoration: 'underline' }}>
          Change it in Settings
        </a>
        .
      </p>
    </EmailDocument>
  );
}
