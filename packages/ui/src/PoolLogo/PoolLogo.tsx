import { Icon } from '../Icon/Icon.tsx';
import styles from './PoolLogo.module.css';

/** Which default logo a pool shows when its admin hasn't uploaded one. */
export type PoolLogoDefault = 'premier-league' | 'plain';

export interface PoolLogoProps {
  /** The address of the picture the pool's admin uploaded. Without it, the default shows. */
  src?: string;
  /**
   * The default: a trophy on dark purple for the Premier League, or on the usual tile colour for
   * other competitions.
   */
  fallback?: PoolLogoDefault;
  className?: string;
}

const fallbackClass: Record<PoolLogoDefault, string | undefined> = {
  'premier-league': styles.premierLeague,
  plain: styles.plain,
};

/**
 * A pool's logo: the admin's picture, or a trophy. It fills the tile it sits in, so the tile sets
 * the size. It is decoration: the pool's name always sits next to it.
 */
export function PoolLogo({ src, fallback = 'plain', className }: PoolLogoProps) {
  const classes = [
    styles.logo,
    src === undefined ? fallbackClass[fallback] : styles.picture,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <span className={classes} aria-hidden="true">
      {src === undefined ? (
        <Icon name="trophy" className={styles.trophy} />
      ) : (
        <img className={styles.image} src={src} alt="" />
      )}
    </span>
  );
}
