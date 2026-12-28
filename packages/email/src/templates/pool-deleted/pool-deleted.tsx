import { render } from '@react-email/render';

import { privacyLine } from '../privacy.ts';
import { seasonRecapLines } from '../season-recap.ts';
import {
  PoolDeleted,
  poolDeletedFooter,
  poolDeletedLead,
  poolDeletedTitle,
} from './PoolDeleted.tsx';

import type { EmailMessage } from '../../sender.ts';
import type { PoolDeletedProps } from './PoolDeleted.tsx';

export interface PoolDeletedInput extends PoolDeletedProps {
  readonly to: string;
}

/** The pool-deleted recap as a ready-to-send email (HTML and plain text). */
export const poolDeletedEmail = async (input: PoolDeletedInput): Promise<EmailMessage> => {
  const { to, ...props } = input;
  const recap = seasonRecapLines(props);
  return {
    to,
    subject: poolDeletedTitle(props),
    text: [
      poolDeletedLead(props),
      ...(recap.length > 0 ? ['', ...recap] : []),
      '',
      `Your leagues: ${props.poolsUrl}`,
      '',
      poolDeletedFooter,
      '',
      privacyLine(props.poolsUrl),
    ].join('\n'),
    html: await render(<PoolDeleted {...props} />),
  };
};
