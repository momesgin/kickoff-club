import { render } from '@react-email/render';

import { privacyLine } from '../privacy.ts';
import { PickReceipt, receiptLead, receiptSummary } from './PickReceipt.tsx';

import type { EmailMessage } from '../../sender.ts';
import type { PickReceiptProps, ReceiptMatch } from './PickReceipt.tsx';

export type { ReceiptPick } from './PickReceipt.tsx';

export interface PickReceiptInput extends PickReceiptProps {
  readonly to: string;
}

const pickText = ({ home, away, pick, note }: ReceiptMatch): string => {
  if (note) return `${note}: not part of this round's picks`;
  switch (pick) {
    case 'home':
      return `You picked ${home}`;
    case 'away':
      return `You picked ${away}`;
    case 'draw':
      return 'You picked a draw';
    case 'sealed':
      return 'Picked, sealed until kickoff';
    case null:
      return 'No pick';
  }
};

/**
 * The plain-text part, written out rather than converted from the HTML, so it reads well on its
 * own (a converted table loses which side was picked).
 */
const plainText = (input: PickReceiptInput): string =>
  [
    receiptLead(input),
    ...input.groups.flatMap((group) => [
      '',
      group.label,
      ...group.matches.map((match) => `- ${match.home} v ${match.away}: ${pickText(match)}`),
    ]),
    '',
    `Open My picks: ${input.picksUrl}`,
    '',
    `You get this email when you submit picks. Turn receipts off in Settings: ${input.settingsUrl}`,
    '',
    privacyLine(input.picksUrl),
  ].join('\n');

/** The pick receipt as a ready-to-send email (HTML and plain text). */
export const pickReceiptEmail = async (input: PickReceiptInput): Promise<EmailMessage> => {
  const { to, ...props } = input;
  const { sealed, picked, total } = receiptSummary(props);
  const subject = sealed
    ? `${props.roundTitle}: ${String(picked)} of ${String(total)} picks sealed`
    : `Your ${props.roundTitle} picks`;

  return {
    to,
    subject,
    text: plainText(input),
    html: await render(<PickReceipt {...props} />),
  };
};
