import styles from './StatCard.module.css';

export interface StatCardProps {
  /** The number, already formatted: "1st", "87", "6 of 10". */
  value: string;
  /** What it counts: "Your rank". */
  label: string;
  className?: string;
}

/**
 * One headline number on the profile and pool pages (Penpot `card / stat-card`). A description
 * list pair, so screen readers hear "Your rank: 1st".
 */
export function StatCard({ value, label, className }: StatCardProps) {
  return (
    <dl className={[styles.card, className].filter(Boolean).join(' ')}>
      <dt className={styles.label}>{label}</dt>
      <dd className={styles.value}>{value}</dd>
    </dl>
  );
}
