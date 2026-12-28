import { space } from '@kickoff/tokens';

import { Block, EmailDocument } from '../layout.tsx';
import { base, darkCss, px } from '../styles.ts';

export interface PoolInviteProps {
  /** The admin who sent it. */
  readonly inviterName: string;
  readonly poolName: string;
  /** "Premier League 2026/27". */
  readonly competition: string;
  /** "matchweek", from the competition. */
  readonly roundWord: string;
  /** The pool's invite link. */
  readonly joinUrl: string;
}

/** The sentence under the title, in both the HTML and the plain-text part. */
export const poolInviteLead = ({
  inviterName,
  poolName,
  competition,
  roundWord,
}: PoolInviteProps) =>
  `${inviterName} invited you to ${poolName}, a ${competition} picks league on Kickoff Club. Pick the winners every ${roundWord}; everyone's picks stay sealed until kickoff.`;

export const poolInviteNote =
  'Sign in with this email address and you’re in straight away. It’s free, with no password.';

export const poolInviteFooter = ({ inviterName }: PoolInviteProps) =>
  `You got this because ${inviterName} entered your address. If you don’t know them, ignore this email and nothing happens.`;

/**
 * An admin's invite by email (#42). Signing in with the address it went to joins the pool without
 * waiting for approval. It's sent once per address and pool, so it has no settings link.
 */
export function PoolInvite(props: PoolInviteProps) {
  const { poolName, joinUrl } = props;
  const lead = poolInviteLead(props);
  return (
    <EmailDocument
      preview={lead}
      css={darkCss}
      bodyClassName="kc-page"
      bodyStyle={base.page}
      width={480}
      appLink={joinUrl}
    >
      <Block style={base.header}>
        <p style={base.brand}>Kickoff Club</p>
      </Block>
      <Block className="kc-card" style={base.card}>
        <p className="kc-text" style={base.title}>
          {`Join ${poolName}`}
        </p>
        <p className="kc-muted" style={base.lead}>
          {lead}
        </p>
        <p style={{ margin: `${px(space['20'])} 0 0` }}>
          <a href={joinUrl} style={base.button}>
            {`Join ${poolName}`}
          </a>
        </p>
        <p className="kc-muted" style={{ ...base.lead, margin: `${px(space['16'])} 0 0` }}>
          {poolInviteNote}
        </p>
      </Block>
      <p className="kc-muted" style={base.footer}>
        {poolInviteFooter(props)}
      </p>
    </EmailDocument>
  );
}
