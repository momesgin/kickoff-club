import { Badge } from '../Badge/Badge.tsx';
import a11y from '../shared/a11y.module.css';
import { kitGlowStyle } from '../shared/kit-glow.ts';
import { KitLogos } from '../shared/kit-logos.tsx';
import raised from '../shared/raised-card.module.css';
import { Shirt } from '../Shirt/Shirt.tsx';
import styles from './PickDuel.module.css';

import type { SplitTeam } from '../SplitBar/split-colours.ts';

export interface DuelPick {
  /** "2 – 1", "Home", or `null` for no pick. */
  text: string | null;
  /** What it earned, at full time: lime for an exact score, green for a right pick, grey for 0. */
  points?: { kind: 'exact' | 'result' | 'wrong'; points: number };
}

export interface PickDuelProps {
  home: SplitTeam;
  away: SplitTeam;
  /** The score, or the kickoff time before the match starts. */
  centre: string;
  /** Under it while the match isn't over: "Live 67'", "Sat 13 Dec", "Postponed". */
  note?: { text: string; live?: boolean };
  yours: DuelPick;
  theirs: DuelPick;
  theirName: string;
  className?: string;
}

const badgeKind = { exact: 'brand', result: 'success', wrong: 'neutral' } as const;

/**
 * One match where you and another player picked differently (#597): the teams and the score, then
 * your pick on the left and theirs on the right, each with its points. Raised, with each team's
 * kit colour and logo behind its side, like the cards on Results.
 */
export function PickDuel({
  home,
  away,
  centre,
  note,
  yours,
  theirs,
  theirName,
  className,
}: PickDuelProps) {
  const pick = (who: string, { text, points }: DuelPick, side: string | undefined) => (
    <p className={[styles.pick, side].filter(Boolean).join(' ')}>
      <span className={styles.who} dir="auto">
        {who}
      </span>{' '}
      <span className={styles.value}>{text ?? 'No pick'}</span>{' '}
      {points !== undefined && (
        <Badge kind={badgeKind[points.kind]} className={styles.points}>
          {points.points > 0 ? `+${String(points.points)}` : String(points.points)}
          <span className={a11y.visuallyHidden}>{points.points === 1 ? ' point' : ' points'}</span>
        </Badge>
      )}
    </p>
  );

  return (
    <article
      className={[styles.card, raised.raisedCard, raised.kitGlow, raised.scaledTeams, className]
        .filter(Boolean)
        .join(' ')}
      style={kitGlowStyle(home, away)}
    >
      <KitLogos home={home.logo} away={away.logo} />
      <div className={styles.match}>
        <span className={[styles.team, raised.scaledTeam].join(' ')}>
          <Shirt className={raised.teamLogo} colour={home.colour} logo={home.logo} />
          <span className={[styles.name, raised.teamName].join(' ')} dir="auto">
            {home.name}
          </span>
        </span>{' '}
        <span className={styles.centre}>
          <span className={styles.score}>{centre}</span>
          {note !== undefined && (
            <Badge kind={note.live === true ? 'danger' : 'neutral'}>{note.text}</Badge>
          )}
        </span>{' '}
        <span className={[styles.team, styles.away, raised.scaledTeam].join(' ')}>
          <span className={[styles.name, raised.teamName].join(' ')} dir="auto">
            {away.name}
          </span>
          <Shirt className={raised.teamLogo} colour={away.colour} logo={away.logo} />
        </span>
      </div>
      <div className={styles.picks}>
        {pick('You', yours, undefined)}
        {pick(theirName, theirs, styles.theirs)}
      </div>
    </article>
  );
}
