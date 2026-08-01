import styles from "./Working.module.css";

/**
 * Stub (#11). §7.2 wants an indeterminate indicator shown only after 150ms so
 * a fast parse doesn't flash it — that timing polish is deliberately deferred;
 * this slice only needs the state to exist and be visually distinct from the
 * other three.
 */
export function Working() {
  return (
    <div className={styles.card} role="status" aria-live="polite">
      Reading your export…
    </div>
  );
}
