import { render } from '@react-email/render';

import { privacyLine } from '../privacy.ts';
import { PoolInvite, poolInviteFooter, poolInviteLead, poolInviteNote } from './PoolInvite.tsx';

import type { EmailMessage } from '../../sender.ts';
import type { PoolInviteProps } from './PoolInvite.tsx';

export interface PoolInviteInput extends PoolInviteProps {
  readonly to: string;
}

/** The email invite as a ready-to-send email (HTML and plain text). */
export const poolInviteEmail = async (input: PoolInviteInput): Promise<EmailMessage> => {
  const { to, ...props } = input;
  return {
    to,
    subject: `${props.inviterName} invited you to ${props.poolName}`,
    text: [
      poolInviteLead(props),
      '',
      `Join ${props.poolName}: ${props.joinUrl}`,
      '',
      poolInviteNote,
      '',
      poolInviteFooter(props),
      '',
      privacyLine(props.joinUrl),
    ].join('\n'),
    html: await render(<PoolInvite {...props} />),
  };
};
