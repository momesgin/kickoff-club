import styles from './StepProgress.module.css';

export interface StepProgressProps {
  /** The current step, from 1. */
  step: number;
  /** How many steps there are. */
  total: number;
  /** The current step's name, e.g. "Name and prize". */
  label: string;
  className?: string;
}

/**
 * Where you are in a short flow (Penpot `form / step-progress`): "Step 2 of 4 · Name and prize"
 * over one bar per step. Sits on the dark header, so it uses the header colours in both themes.
 * Screen readers get the sentence; the bars repeat it and are hidden from them.
 */
export function StepProgress({ step, total, label, className }: StepProgressProps) {
  return (
    <div className={[styles.progress, className].filter(Boolean).join(' ')}>
      <p className={styles.label}>
        Step {step} of {total} · {label}
      </p>
      <ol className={styles.bars} aria-hidden="true">
        {Array.from({ length: total }, (_, index) => (
          <li key={index} className={index < step ? styles.done : styles.todo} />
        ))}
      </ol>
    </div>
  );
}
