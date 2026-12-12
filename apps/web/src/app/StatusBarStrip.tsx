import styles from './status-bar-strip.module.css';

/**
 * A strip behind the status bar of the installed iPhone app, in the header colour. It is a real
 * element, not a pseudo-element: since iOS 26, Safari tints the status bar area from a fixed
 * element at the top of the page and skips pseudo-elements and the `theme-color` meta tag (#271).
 */
export function StatusBarStrip() {
  return <div className={styles.strip} aria-hidden="true" />;
}
