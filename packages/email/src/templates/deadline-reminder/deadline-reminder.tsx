import { render } from '@react-email/render';

import { privacyLine } from '../privacy.ts';
import {
  DeadlineReminder,
  reminderLead,
  reminderLeagues,
  reminderReason,
} from './DeadlineReminder.tsx';

import type { EmailMessage } from '../../sender.ts';
import type { DeadlineReminderProps } from './DeadlineReminder.tsx';

export interface DeadlineReminderInput extends DeadlineReminderProps {
  readonly to: string;
}

/** The deadline reminder as a ready-to-send email (HTML and plain text). */
export const deadlineReminderEmail = async (
  input: DeadlineReminderInput,
): Promise<EmailMessage> => {
  const { to, ...props } = input;
  const leagues = reminderLeagues(props);
  return {
    to,
    subject: `${props.roundTitle} locks in ${props.timeLeft}: ${String(props.missing)} ${
      props.missing === 1 ? 'pick' : 'picks'
    } to make`,
    text: [
      reminderLead(props),
      ...(leagues === null ? [] : [leagues]),
      '',
      `Make my picks: ${props.picksUrl}`,
      '',
      `${reminderReason(props)} ${
        props.remindedBy === undefined ? 'Change it in Settings' : 'Turn reminders off in Settings'
      }: ${props.settingsUrl}`,
      '',
      privacyLine(props.picksUrl),
    ].join('\n'),
    html: await render(<DeadlineReminder {...props} />),
  };
};
