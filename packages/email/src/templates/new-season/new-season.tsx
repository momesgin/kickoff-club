import { render } from '@react-email/render';

import { privacyLine } from '../privacy.ts';
import {
  NewSeason,
  newSeasonFooter,
  newSeasonLead,
  newSeasonLeaveLink,
  newSeasonLeaveQuestion,
  newSeasonTitle,
} from './NewSeason.tsx';

import type { EmailMessage } from '../../sender.ts';
import type { NewSeasonProps } from './NewSeason.tsx';

export interface NewSeasonInput extends NewSeasonProps {
  readonly to: string;
}

/** The new-season email as a ready-to-send email (HTML and plain text). */
export const newSeasonEmail = async (input: NewSeasonInput): Promise<EmailMessage> => {
  const { to, ...props } = input;
  return {
    to,
    subject: newSeasonTitle(props),
    text: [
      newSeasonLead(props),
      '',
      `Open ${props.poolName}: ${props.poolUrl}`,
      '',
      `${newSeasonLeaveQuestion} ${newSeasonLeaveLink}: ${props.leaveUrl}`,
      '',
      newSeasonFooter(props),
      '',
      privacyLine(props.poolUrl),
    ].join('\n'),
    html: await render(<NewSeason {...props} />),
  };
};
