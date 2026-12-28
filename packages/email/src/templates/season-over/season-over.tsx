import { render } from '@react-email/render';

import { privacyLine } from '../privacy.ts';
import { seasonRecapLines } from '../season-recap.ts';
import { SeasonOver, seasonOverFooter, seasonOverLead, seasonOverTitle } from './SeasonOver.tsx';

import type { EmailMessage } from '../../sender.ts';
import type { SeasonOverProps } from './SeasonOver.tsx';

export interface SeasonOverInput extends SeasonOverProps {
  readonly to: string;
}

/** The season-over recap as a ready-to-send email (HTML and plain text). */
export const seasonOverEmail = async (input: SeasonOverInput): Promise<EmailMessage> => {
  const { to, ...props } = input;
  const recap = seasonRecapLines(props);
  return {
    to,
    subject: seasonOverTitle(props),
    text: [
      seasonOverLead(props),
      ...(recap.length > 0 ? ['', ...recap] : []),
      '',
      `Final table: ${props.tableUrl}`,
      '',
      seasonOverFooter(props),
      '',
      privacyLine(props.tableUrl),
    ].join('\n'),
    html: await render(<SeasonOver {...props} />),
  };
};
