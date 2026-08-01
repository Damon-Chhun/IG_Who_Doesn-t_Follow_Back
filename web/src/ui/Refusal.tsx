import styles from "./Refusal.module.css";

interface RefusalProps {
  message: string;
  onReset: () => void;
}

/**
 * Stub (#11). #13 turns each `analyzeExport` throw into a classified
 * `Failure` with the canonical §6 copy, title, fix, and guide link. Until
 * then every failure lands here with the caught error's message — enough to
 * prove the state exists and is mutually exclusive with the other three.
 */
export function Refusal({ message, onReset }: RefusalProps) {
  return (
    <div className={styles.card} role="alert">
      <p className={styles.tag}>Couldn&rsquo;t read that file</p>
      <p className={styles.body}>{message}</p>
      <button type="button" className={styles.reset} onClick={onReset}>
        Choose a different file
      </button>
    </div>
  );
}
