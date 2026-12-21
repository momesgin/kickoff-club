import raised from './raised-card.module.css';

export interface KitLogosProps {
  /** The home team's uploaded logo address, if it has one. */
  home?: string | undefined;
  /** The away team's uploaded logo address, if it has one. */
  away?: string | undefined;
}

/**
 * The big faded logos behind a raised card's sides (#552), one for each team with an uploaded
 * logo. Put them inside a `raisedCard`. They are decoration, so screen readers skip them.
 */
export function KitLogos({ home, away }: KitLogosProps) {
  const layer = (logo: string, side: 'home' | 'away') => (
    <span
      className={[raised.kitLogo, side === 'home' ? raised.kitLogoHome : raised.kitLogoAway].join(
        ' ',
      )}
      aria-hidden="true"
    >
      <img className={raised.kitLogoImage} src={logo} alt="" decoding="async" draggable={false} />
    </span>
  );
  return (
    <>
      {home && layer(home, 'home')}
      {away && layer(away, 'away')}
    </>
  );
}
