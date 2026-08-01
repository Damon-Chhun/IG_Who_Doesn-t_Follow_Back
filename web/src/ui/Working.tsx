import { useEffect, useState } from "react";
import styles from "./Working.module.css";

/** Parsing 147 KB is imperceptible; this exists to avoid a flash on a fast parse (§7.2). */
const REVEAL_DELAY_MS = 150;

/**
 * The working state (§7.2). Renders nothing for the first 150ms so a fast
 * parse goes straight from idle to results without a flicker, then shows an
 * indeterminate spinner — never a fake percentage, since there's nothing
 * meaningful to measure progress against.
 */
export function Working() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(true), REVEAL_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <div className={styles.card} role="status" aria-live="polite">
      <span className={styles.spinner} aria-hidden="true" />
      Reading your export…
    </div>
  );
}
