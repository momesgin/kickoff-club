import { Badge } from '../Badge/Badge.tsx';
import { Icon } from '../Icon/Icon.tsx';
import a11y from '../shared/a11y.module.css';
import { kitGlowStyle, liveGlowStyle, liveStart } from '../shared/kit-glow.ts';
import { KitLogos } from '../shared/kit-logos.tsx';
import raised from '../shared/raised-card.module.css';
import { Shirt } from '../Shirt/Shirt.tsx';
import { SplitBar } from '../SplitBar/SplitBar.tsx';
import styles from './ResultsCard.module.css';

import type { Pick } from '../PickToggle/PickToggle.tsx';
import type { SplitTeam } from '../SplitBar/split-colours.ts';
import type { ReactNode } from 'react';

/**
 * `sealed` before the round's deadline (nobody's picks show), `upcoming` after it for a match not
 * yet started (picks show, no score), `live` while playing, `final` at full time, `corrected` when
 * an admin fixed a wrong result from the data feed.
 */
export type ResultStatus = 'sealed' | 'upcoming' | 'live' | 'final' | 'corrected';

/** What a typed score earned (#469): 3 for the exact score, 1 for the right result, 0 else. */
export interface ScorePoints {
  kind: 'exact' | 'result' | 'wrong';
  points: number;
}

const pointsBadge = {
  exact: { kind: 'brand', word: 'exact' },
  result: { kind: 'success', word: 'result' },
  wrong: { kind: 'danger', word: '' },
} as const;

/** "+3 exact", "+1 result", or "0". */
export const pointsLabel = ({ kind, points }: ScorePoints): string =>
  points === 0 ? '0' : `+${String(points)} ${pointsBadge[kind].word}`.trim();

export interface ResultsCardProps {
  home: SplitTeam;
  away: SplitTeam;
  status: ResultStatus;
  /** Goals, once the match has started. */
  score?: { home: number; away: number };
  /**
   * Before kickoff: the time large ("15:00") and the date in the badge ("Sat 13 Dec"), or a note
   * such as "Postponed" in its place.
   */
  kickoff?: { time: string; date: string };
  /** Live minute for the badge, e.g. "67'". */
  minute?: string;
  /** How many in the pool backed each side. Only shown after kickoff. */
  split?: { home: number; away: number; draw?: number };
  /** The viewer's pick; `null` if they didn't pick. */
  yourPick?: Pick | null;
  /** Whether the viewer's pick won. Leave out while the match is live. */
  outcome?: 'right' | 'wrong';
  /**
   * The score the viewer typed, for a player in a score league (#469); `null` if they typed none.
   * Leave it out for a player in no score league.
   */
  yourScore?: { home: number; away: number } | null;
  /** What `yourScore` earned, at full time. */
  scorePoints?: ScorePoints;
  /** Says under a `sealed` match that picks are sealed. Turn off where the page says it once. */
  sealedNote?: boolean;
  /** Who changed the result and why, for `corrected`. */
  correction?: ReactNode;
  /**
   * Makes the whole card a button, e.g. to open who picked what. Leave it out while picks are
   * sealed.
   */
  onSelect?: () => void;
  /** What the button says to screen readers, e.g. "See who picked what in Arsenal 2–1 Chelsea". */
  selectLabel?: string;
  /**
   * Goes at the bottom of the card once picks are open, e.g. how everyone in the league picked
   * the match (#496). Leave out `onSelect` when it holds a button.
   */
  children?: ReactNode;
  className?: string;
}

function splitSentence(
  home: string,
  away: string,
  split: { home: number; away: number; draw?: number },
): string {
  const draw = split.draw ?? 0;
  if (split.home + split.away + draw === 0) return 'No picks';
  const parts = [`${String(split.home)} backed ${home}`];
  if (draw > 0) parts.push(`${String(draw)} a draw`);
  parts.push(`${String(split.away)} ${away}`);
  return parts.join(', ');
}

/**
 * One match on the Results page (Penpot `results / results-card`): teams and score, then how the
 * pool split, and the score the viewer typed with its points (#469). It is a raised card with
 * each team's kit colour glowing on its side, or its uploaded logo there instead, like My picks
 * (#501, #552). The team you picked (or the score, for a draw) is in the picked colour, then green
 * with a tick or red with a cross at full time. Picks stay sealed until kickoff. While the match is
 * live, both kit colours move behind the score and uploaded logos wave like flags.
 */
export function ResultsCard({
  home,
  away,
  status,
  score,
  kickoff,
  minute,
  split,
  yourPick,
  outcome,
  yourScore,
  scorePoints,
  sealedNote = true,
  correction,
  onSelect,
  selectLabel,
  children,
  className,
}: ResultsCardProps) {
  const sealed = status === 'sealed';
  const live = status === 'live';
  const notStarted = sealed || status === 'upcoming';
  const badge = live ? (
    <Badge kind="danger">{minute === undefined ? 'Live' : `Live ${minute}`}</Badge>
  ) : notStarted ? (
    kickoff !== undefined && <Badge kind="neutral">{kickoff.date}</Badge>
  ) : (
    <Badge kind="neutral">FT</Badge>
  );
  const centre = notStarted
    ? (kickoff?.time ?? '')
    : score === undefined
      ? '–'
      : `${String(score.home)} – ${String(score.away)}`;
  const picks = !sealed;
  const mark = (side: Pick) =>
    picks && yourPick === side
      ? [styles.picked, outcome && styles[outcome]].filter(Boolean).join(' ')
      : undefined;
  const markText = (side: Pick) =>
    picks &&
    yourPick === side && (
      <>
        {outcome === 'right' && <Icon name="check" size="sm" className={styles.markIcon} />}
        {outcome === 'wrong' && <Icon name="close" size="sm" className={styles.markIcon} />}
        <span className={a11y.visuallyHidden}>
          {outcome === undefined ? ', your pick' : `, your pick, ${outcome}`}
        </span>
      </>
    );
  const teamName = (team: SplitTeam, side: 'home' | 'away') => (
    <span className={[styles.nameRow, mark(side)].filter(Boolean).join(' ')}>
      <span className={[styles.name, raised.teamName].join(' ')} dir="auto">
        {team.name}
      </span>
      {markText(side)}
    </span>
  );

  return (
    <article
      className={[
        styles.card,
        raised.raisedCard,
        raised.kitGlow,
        raised.scaledTeams,
        live && raised.kitGlowLive,
        onSelect && styles.selectable,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      style={live ? liveGlowStyle(home.colour, away.colour) : kitGlowStyle(home, away)}
    >
      {live && <span className={raised.liveGlow} aria-hidden="true" />}
      <KitLogos
        home={home.logo}
        away={away.logo}
        wave={live ? liveStart(home.colour, away.colour) : undefined}
      />
      <div className={styles.scoreRow}>
        <div className={[styles.team, raised.scaledTeam].join(' ')}>
          <Shirt className={raised.teamLogo} colour={home.colour} logo={home.logo} />
          {teamName(home, 'home')}
        </div>
        <div className={styles.centre}>
          <span className={[styles.scoreLine, mark('draw')].filter(Boolean).join(' ')}>
            <span className={styles.score}>{centre}</span>
            {markText('draw')}
          </span>
          {badge}
        </div>
        <div className={[styles.team, styles.awayTeam, raised.scaledTeam].join(' ')}>
          <Shirt className={raised.teamLogo} colour={away.colour} logo={away.logo} />
          {teamName(away, 'away')}
        </div>
      </div>

      {sealed ? (
        sealedNote && (
          <p className={styles.sealed}>
            <Icon name="lock" size="sm" />
            Picks sealed until kickoff
          </p>
        )
      ) : (
        <>
          {split !== undefined && (
            <SplitBar
              home={home}
              away={away}
              homeCount={split.home}
              awayCount={split.away}
              drawCount={split.draw}
              label={splitSentence(home.name, away.name, split)}
            />
          )}
          {yourScore !== undefined && (
            <p className={styles.yourScore}>
              <span className={styles.yourScoreLabel}>Your score</span>
              <span className={styles.yourScoreValue}>
                {yourScore === null
                  ? 'None'
                  : `${String(yourScore.home)} – ${String(yourScore.away)}`}
              </span>
              {scorePoints !== undefined && (
                <Badge kind={pointsBadge[scorePoints.kind].kind} className={styles.points}>
                  {pointsLabel(scorePoints)}
                  {scorePoints.points === 0 && <span className={a11y.visuallyHidden}> points</span>}
                </Badge>
              )}
            </p>
          )}
          {yourPick === null && <p className={a11y.visuallyHidden}>You didn’t pick</p>}
          {status === 'corrected' && (
            <p className={styles.correction}>
              <Badge kind="warning" className={styles.correctionBadge}>
                Corrected
              </Badge>
              {correction !== undefined && <span className={styles.note}>{correction}</span>}
            </p>
          )}
          {children}
        </>
      )}
      {onSelect !== undefined && (
        <button
          type="button"
          className={styles.select}
          aria-haspopup="dialog"
          aria-label={selectLabel}
          onClick={onSelect}
        />
      )}
    </article>
  );
}
