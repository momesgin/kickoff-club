import raised from './raised-card.module.css';
import { WavingLogo } from './waving-logo.tsx';

export interface KitLogosProps {
  /** The home team's uploaded logo address, if it has one. */
  home?: string | undefined;
  /** The away team's uploaded logo address, if it has one. */
  away?: string | undefined;
  /**
   * Makes the logos wave like flags, for a live match: the second in the motion to start at.
   * Leave it out for still logos.
   */
  wave?: number | undefined;
}

/**
 * The big faded logos behind a raised card's sides (#552), one for each team with an uploaded
 * logo. Put them inside a `raisedCard`. They are decoration, so screen readers skip them.
 */
export function KitLogos({ home, away, wave }: KitLogosProps) {
  const layer = (logo: string, side: 'home' | 'away') => (
    <span
      className={[raised.kitLogo, side === 'home' ? raised.kitLogoHome : raised.kitLogoAway].join(
        ' ',
      )}
      aria-hidden="true"
    >
      {wave === undefined ? (
        <img className={raised.kitLogoImage} src={logo} alt="" decoding="async" draggable={false} />
      ) : (
        <WavingLogo src={logo} side={side} start={side === 'home' ? wave : wave + 1} />
      )}
    </span>
  );
  return (
    <>
      {home && layer(home, 'home')}
      {away && layer(away, 'away')}
    </>
  );
}
