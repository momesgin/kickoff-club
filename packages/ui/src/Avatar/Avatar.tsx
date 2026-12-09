import styles from './Avatar.module.css';
import { initials } from './initials.ts';

export interface AvatarProps {
  /** The player's display name. Only its initials are shown. */
  name: string;
  /** `sm` 24px (dense lists), `md` 32px, `lg` 40px. */
  size?: 'sm' | 'md' | 'lg';
  /** Highlights the signed-in player's own avatar. */
  you?: boolean;
  /**
   * Announce the avatar by the player's name. Off by default: an avatar usually sits next to the
   * name, which screen readers already read.
   */
  labelled?: boolean;
  className?: string;
}

/**
 * A player's initials in a circle (Penpot `avatar`). No photos: we don't collect them, and
 * initials work for players imported from a spreadsheet too.
 */
export function Avatar({
  name,
  size = 'md',
  you = false,
  labelled = false,
  className,
}: AvatarProps) {
  const classes = [styles.avatar, size !== 'md' && styles[size], you && styles.you, className]
    .filter(Boolean)
    .join(' ');
  // A blank name can't be announced, so the avatar stays decorative rather than naming nothing.
  const label = name.trim();
  const a11y = labelled && label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true };

  return (
    <span className={classes} {...a11y}>
      {initials(name)}
    </span>
  );
}
