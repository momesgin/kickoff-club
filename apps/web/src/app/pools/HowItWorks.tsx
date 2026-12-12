import { Icon } from '@kickoff/ui';

import styles from './pools.module.css';

import type { IconName } from '@kickoff/ui';

const steps: readonly { icon: IconName; title: string; body: string }[] = [
  {
    icon: 'picks',
    title: 'Pick every match',
    body: 'Home, Draw or Away for each match of the matchweek, before kickoff.',
  },
  {
    icon: 'lock',
    title: 'Sealed until kickoff',
    body: 'Your picks are locked on your phone. Nobody sees them, not even the admin.',
  },
  {
    icon: 'results',
    title: 'Win the season',
    body: 'Points for each right pick. The table shows who leads after every matchweek.',
  },
];

/**
 * "How it works" beside the empty Your pools on wide screens and under it on phones (#161,
 * option A), so a new player learns the game while they decide to start or join a pool.
 */
export function HowItWorks() {
  return (
    <aside className={styles.howItWorks} aria-labelledby="how-it-works">
      <h2 id="how-it-works" className={styles.overline}>
        How it works
      </h2>
      <ol className={styles.steps}>
        {steps.map((step) => (
          <li key={step.title} className={styles.step}>
            <span className={styles.stepIcon} aria-hidden="true">
              <Icon name={step.icon} />
            </span>
            <span className={styles.stepText}>
              <span className={styles.stepTitle}>{step.title}</span>
              <span className={styles.stepBody}>{step.body}</span>
            </span>
          </li>
        ))}
      </ol>
    </aside>
  );
}
