import type { Analysis } from "../parse/analyze";
import styles from "./Results.module.css";

interface ResultsProps {
  analysis: Analysis;
  onReset: () => void;
}

/**
 * The results state (§7.2, §7.3). This slice renders the primary
 * non-followers list only — the fans toggle, search, copy, and CSV export are
 * later tickets. The headline is the one piece of §7.3 the tracer bullet must
 * get right: it's the proof the parser and the screen actually meet.
 */
export function Results({ analysis, onReset }: ResultsProps) {
  const { nonFollowers, counts } = analysis;

  return (
    <div>
      <div className={styles.headerRow}>
        <p className={styles.headline} aria-live="polite">
          <span className={styles.count}>{counts.nonFollowers}</span> of{" "}
          {counts.following} you follow don&rsquo;t follow you back
        </p>
        <button type="button" className={styles.reset} onClick={onReset}>
          Choose a different file
        </button>
      </div>
      <ul className={styles.grid}>
        {nonFollowers.map((account) => (
          <li key={account.handle} className={styles.card}>
            <a
              href={account.href ?? undefined}
              target="_blank"
              rel="noopener noreferrer"
            >
              {account.display}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
