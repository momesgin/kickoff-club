import { render } from '@react-email/render';

import { DeadlineReminder, reminderLead } from './DeadlineReminder.tsx';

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
  return {
    to,
    subject: `${props.roundTitle} locks in ${props.timeLeft}: ${String(props.missing)} ${
      props.missing === 1 ? 'pick' : 'picks'
    } to make`,
    text: [
      reminderLead(props),
      '',
      `Make my picks: ${props.picksUrl}`,
      '',
      `You get this because deadline reminders are on. Change it in Settings: ${props.settingsUrl}`,
    ].join('\n'),
    html: await render(<DeadlineReminder {...props} />),
  };
};
