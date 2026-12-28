import { space } from '@kickoff/tokens';

import { Block, EmailDocument } from '../layout.tsx';
import { joinNames } from '../season-recap.ts';
import { base, darkCss, px } from '../styles.ts';

export interface DeadlineReminderProps {
  /**
   * The leagues the picks count in. The automatic reminder names all of the player's leagues in
   * the round's season (#448); a reminder an admin sends names their league only.
   */
  readonly leagueNames: readonly string[];
  /** "Matchweek 15". */
  readonly roundTitle: string;
  /** "Sat 13 Dec · 12:30" in the player's time zone. */
  readonly deadline: string;
  /** "2 hours", "1 day": how far off the deadline is, roughly. */
  readonly timeLeft: string;
  readonly missing: number;
  readonly total: number;
  readonly picksUrl: string;
  readonly settingsUrl: string;
  /** Set when an admin pressed Remind in Manage › Matchweek: their name. */
  readonly remindedBy?: string;
}

const matchesWord = (count: number) => (count === 1 ? 'match' : 'matches');

/** The sentence under the title, in both the HTML and the plain-text part. */
export const reminderLead = ({ leagueNames, deadline, missing, total }: DeadlineReminderProps) => {
  // With one league its name fits in the sentence; with more, `reminderLeagues` lists them.
  const where = leagueNames.length === 1 ? ` in ${leagueNames[0] ?? ''}` : '';
  return missing === total
    ? `You haven't picked any of the ${String(total)} ${matchesWord(total)}${where} yet. Picks lock at ${deadline}.`
    : `${String(missing)} of ${String(total)} ${matchesWord(total)}${where} still need a pick. Picks lock at ${deadline}.`;
};

/** With two or more leagues, the line that names them. Null with one. */
export const reminderLeagues = ({ leagueNames }: DeadlineReminderProps): string | null =>
  leagueNames.length < 2
    ? null
    : `Each pick counts in all your leagues: ${joinNames(leagueNames)}.`;

/** Why the player got this, in the footer of both parts. */
export const reminderReason = ({ remindedBy, leagueNames }: DeadlineReminderProps) =>
  remindedBy === undefined
    ? 'You get this because deadline reminders are on.'
    : `${remindedBy}, who runs ${joinNames(leagueNames)}, asked us to remind you.`;

/**
 * Sent before the deadline to players with picks still to make (#33), or when an admin presses
 * Remind (#43). Never names a pick.
 */
export function DeadlineReminder(props: DeadlineReminderProps) {
  const { roundTitle, timeLeft, picksUrl, settingsUrl } = props;
  const lead = reminderLead(props);
  const leagues = reminderLeagues(props);
  return (
    <EmailDocument
      preview={lead}
      css={darkCss}
      bodyClassName="kc-page"
      bodyStyle={base.page}
      width={480}
      appLink={picksUrl}
    >
      <Block style={base.header}>
        <p style={base.brand}>Kickoff Club</p>
      </Block>
      <Block className="kc-card" style={base.card}>
        <p className="kc-text" style={base.title}>
          {`${roundTitle} locks in ${timeLeft}`}
        </p>
        <p className="kc-muted" style={base.lead}>
          {lead}
        </p>
        {leagues === null ? null : (
          <p className="kc-muted" style={base.lead}>
            {leagues}
          </p>
        )}
        <p style={{ margin: `${px(space['20'])} 0 0` }}>
          <a href={picksUrl} style={base.button}>
            Make my picks
          </a>
        </p>
      </Block>
      <p className="kc-muted" style={base.footer}>
        {`${reminderReason(props)} `}
        <a href={settingsUrl} style={{ color: 'inherit', textDecoration: 'underline' }}>
          {props.remindedBy === undefined
            ? 'Change it in Settings'
            : 'Turn reminders off in Settings'}
        </a>
        .
      </p>
    </EmailDocument>
  );
}
