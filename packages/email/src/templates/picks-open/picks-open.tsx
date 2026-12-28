import { render } from '@react-email/render';

import { privacyLine } from '../privacy.ts';
import { PicksOpen, picksOpenFooter, picksOpenLead } from './PicksOpen.tsx';

import type { EmailMessage } from '../../sender.ts';
import type { ReceiptMatch } from '../pick-receipt/PickReceipt.tsx';
import type { PicksOpenProps } from './PicksOpen.tsx';

export interface PicksOpenInput extends PicksOpenProps {
  readonly to: string;
}

const pickText = ({ home, away, pick, score, note }: ReceiptMatch): string => {
  if (note) return `${note}: not part of this round's picks`;
  if (score) return `You picked ${home} ${String(score.home)}–${String(score.away)} ${away}`;
  if (pick === 'home') return `You picked ${home}`;
  if (pick === 'away') return `You picked ${away}`;
  if (pick === 'draw') return 'You picked a draw';
  return 'No pick';
};

const plainText = (input: PicksOpenInput): string =>
  [
    picksOpenLead(input),
    ...(input.groups ?? []).flatMap((group) => [
      '',
      group.label,
      ...group.matches.map((match) => `- ${match.home} v ${match.away}: ${pickText(match)}`),
    ]),
    '',
    `See everyone’s picks: ${input.resultsUrl}`,
    '',
    `${picksOpenFooter(input)} Change it in Settings: ${input.settingsUrl}`,
    '',
    privacyLine(input.resultsUrl),
  ].join('\n');

/** The "picks are open" email, ready to send (HTML and plain text). */
export const picksOpenEmail = async (input: PicksOpenInput): Promise<EmailMessage> => {
  const { to, ...props } = input;
  return {
    to,
    subject: `${props.roundTitle} picks are open`,
    text: plainText(input),
    html: await render(<PicksOpen {...props} />),
  };
};
