import { fontSize, light, radius, space } from '@kickoff/tokens';

import { Block, Columns, EmailDocument } from '../layout.tsx';
import { base, darkCss, px } from '../styles.ts';

import type { CSSProperties } from 'react';

/** What the receipt shows for one match. `sealed`: picked, but not readable until kickoff. */
export type ReceiptPick = 'home' | 'draw' | 'away' | 'sealed' | null;

export interface ReceiptMatch {
  readonly home: string;
  readonly away: string;
  readonly pick: ReceiptPick;
  /** The typed score in a league that reads scores; `pick` is then its result. */
  readonly score?: { readonly home: number; readonly away: number };
  /** "Postponed", "Cancelled": the match can't be picked this round. */
  readonly note?: string;
}

export interface ReceiptGroup {
  /** "Sat 13 Dec · 12:30" in the player's time zone. */
  readonly label: string;
  readonly matches: readonly ReceiptMatch[];
}

export interface PickReceiptProps {
  readonly poolName: string;
  /** "Matchweek 15". */
  readonly roundTitle: string;
  /** "Sat 13 Dec · 12:30": when picks lock and open. */
  readonly deadline: string;
  readonly groups: readonly ReceiptGroup[];
  /** The My picks page. */
  readonly picksUrl: string;
  /** Where receipts are turned off. */
  readonly settingsUrl: string;
}

const s = {
  ...base,
  groupLabel: {
    margin: `${px(space['20'])} 0 ${px(space['8'])}`,
    color: light.textSecondary,
    fontSize: px(fontSize['12']),
    fontWeight: 600,
    letterSpacing: '0.06em',
    textTransform: 'uppercase',
  },
  row: {
    backgroundColor: light.bgSunken,
    borderRadius: px(radius.md),
    marginBottom: px(space['6']),
  },
  team: {
    padding: `${px(space['10'])} ${px(space['12'])}`,
    color: light.textPrimary,
    fontSize: px(fontSize['15']),
    fontWeight: 600,
    borderRadius: px(radius.md),
  },
  middle: {
    whiteSpace: 'nowrap',
    padding: `${px(space['10'])} ${px(space['4'])}`,
    color: light.textSecondary,
    fontSize: px(fontSize['12']),
    fontWeight: 700,
    borderRadius: px(radius.md),
  },
  picked: { backgroundColor: light.accentPicked, color: light.textOnPicked },
  status: {
    margin: `${px(space['4'])} 0 ${px(space['8'])}`,
    color: light.textSecondary,
    fontSize: px(fontSize['13']),
  },
} satisfies Record<string, CSSProperties>;

const check = '✓ ';

/** Under each match: what happened to the pick. Nothing when the row already says it. */
const statusLine = (match: ReceiptMatch): string | undefined => {
  if (match.note) return `${match.note}. Not part of this round's picks.`;
  if (match.pick === 'sealed') return 'Picked. Sealed until kickoff.';
  if (match.pick === null) return 'No pick.';
  return undefined;
};

export function MatchLine({ match }: { readonly match: ReceiptMatch }) {
  const { score } = match;
  const cell = (side: 'home' | 'draw' | 'away', base: CSSProperties) => {
    const isPicked = score ? side === 'draw' : match.pick === side;
    return {
      style: isPicked ? { ...base, ...s.picked } : base,
      className: isPicked ? 'kc-picked' : side === 'draw' ? 'kc-muted' : 'kc-text',
      mark: isPicked ? check : '',
      width: side === 'draw' ? '80' : '45%',
    };
  };
  const home = cell('home', s.team);
  const draw = cell('draw', s.middle);
  const away = cell('away', s.team);
  const status = statusLine(match);

  return (
    <>
      {/* Home always on the left, away on the right. */}
      <Columns
        className="kc-row"
        style={s.row}
        cells={[
          { id: 'home', ...home, children: `${home.mark}${match.home}` },
          {
            id: 'middle',
            ...draw,
            align: 'center',
            children: score
              ? `${String(score.home)} – ${String(score.away)}`
              : match.pick === 'draw'
                ? `${check}Draw`
                : 'v',
          },
          { id: 'away', ...away, align: 'right', children: `${away.mark}${match.away}` },
        ]}
      />
      {status && (
        <p className="kc-muted" style={s.status}>
          {status}
        </p>
      )}
    </>
  );
}

export const countPicked = (groups: readonly ReceiptGroup[]) => {
  const open = groups.flatMap((group) => group.matches).filter((match) => !match.note);
  return { picked: open.filter((match) => match.pick !== null).length, total: open.length };
};

export const receiptSummary = ({ groups, roundTitle, poolName }: PickReceiptProps) => {
  const { picked, total } = countPicked(groups);
  const sealed = groups.some((group) => group.matches.some((match) => match.pick === 'sealed'));
  return {
    sealed,
    picked,
    total,
    preview: sealed
      ? `${String(picked)} of ${String(total)} picks sealed for ${roundTitle} in ${poolName}.`
      : `Your ${roundTitle} picks in ${poolName}: ${String(picked)} of ${String(total)}.`,
  };
};

/** The sentence under the title, in both the HTML and the plain-text part. */
export const receiptLead = (props: PickReceiptProps): string => {
  const { sealed, preview } = receiptSummary(props);
  return sealed
    ? `${preview} Nobody can read them, not even the league admin, until they open at ${props.deadline}. Until then, only the device you picked on can show them. We’ll email you the full list when they open.`
    : `${props.poolName}. Picks locked at ${props.deadline}.`;
};

/**
 * The pick receipt (#29): every match of the round, one per row like My picks, with the player's
 * pick. Before kickoff the picks are sealed, so the rows say "Sealed" instead of naming a side.
 */
export function PickReceipt(props: PickReceiptProps) {
  const { roundTitle, groups, picksUrl, settingsUrl } = props;
  const { preview } = receiptSummary(props);

  return (
    <EmailDocument
      preview={preview}
      css={darkCss}
      bodyClassName="kc-page"
      bodyStyle={s.page}
      width={480}
      appLink={picksUrl}
    >
      <Block style={s.header}>
        <p style={s.brand}>Kickoff Club</p>
      </Block>
      <Block className="kc-card" style={s.card}>
        <p className="kc-text" style={s.title}>
          {roundTitle} picks
        </p>
        <p className="kc-muted" style={s.lead}>
          {receiptLead(props)}
        </p>
        {groups.map((group) => (
          <div key={group.label}>
            <p className="kc-muted" style={s.groupLabel}>
              {group.label}
            </p>
            {group.matches.map((match) => (
              <MatchLine key={`${match.home}-${match.away}`} match={match} />
            ))}
          </div>
        ))}
        <p style={{ margin: `${px(space['20'])} 0 0` }}>
          <a href={picksUrl} style={s.button}>
            Open My picks
          </a>
        </p>
      </Block>
      <p className="kc-muted" style={s.footer}>
        You get this email when you submit picks.{' '}
        <a href={settingsUrl} style={{ color: 'inherit', textDecoration: 'underline' }}>
          Turn receipts off in Settings
        </a>
        .
      </p>
    </EmailDocument>
  );
}
