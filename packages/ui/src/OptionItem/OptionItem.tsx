import styles from './OptionItem.module.css';

export interface OptionItemProps {
  label: string;
  /** What happens, in a sentence. */
  description?: string;
  /** `danger` for destructive actions such as Void match. */
  kind?: 'default' | 'danger';
  onClick: () => void;
  className?: string;
}

/**
 * An action with an explanation, for options sheets such as the admin's ⋮ menu on a match
 * (Penpot `list / option-item`, Kind default / danger). The whole text is the button's name, so
 * what voice-control users see is what they can say ("Click Void match").
 */
export function OptionItem({
  label,
  description,
  kind = 'default',
  onClick,
  className,
}: OptionItemProps) {
  const classes = [styles.option, kind === 'danger' && styles.danger, className]
    .filter(Boolean)
    .join(' ');

  return (
    <button type="button" className={classes} onClick={onClick}>
      <span className={styles.label}>{label}</span>
      {description && <span className={styles.description}>{description}</span>}
    </button>
  );
}
