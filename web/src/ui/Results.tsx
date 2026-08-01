import type { Analysis } from "../parse/analyze";
import { Avatar } from "./Avatar";
import styles from "./Results.module.css";

interface ResultsProps {
  analysis: Analysis;
  onReset: () => void;
}

/**
 * The three §4.6 copy variants for a legitimate zero. Presence of the file
 * decides, not the count — by the time `Results` renders, both files are
 * known present (an absent one is a refusal, §6), so these counts being zero
 * only ever mean "valid, empty," never "missing."
 */
function zeroNote(counts: Analysis["counts"]): string | null {
  if (counts.following === 0 && counts.followers === 0) {
    return "This export has no followers and no following.";
  }
  if (counts.following === 0) {
    return "You don’t follow anyone yet, so there’s nobody who could be ignoring you.";
  }
  if (counts.followers === 0) {
    return `Nobody follows you back yet — all ${counts.following} accounts you follow are listed below.`;
  }
  return null;
}

/**
 * The results state (§7.2, §7.3). This slice renders the primary
 * non-followers list only — the fans toggle, search, copy, and CSV export are
 * later tickets. The headline is the one piece of §7.3 the tracer bullet must
 * get right: it's the proof the parser and the screen actually meet.
 */
export function Results({ analysis, onReset }: ResultsProps) {
  const { nonFollowers, counts } = analysis;
  const note = zeroNote(counts);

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
      {note && <p className={styles.zeroNote}>{note}</p>}
      <ul className={styles.grid}>
        {nonFollowers.map((account) => (
          <li key={account.handle} className={styles.card}>
            <a
              className={styles.link}
              href={account.href ?? undefined}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Avatar handle={account.handle} display={account.display} />
              <span className={styles.who}>
                <span className={styles.username}>{account.display}</span>
                <span className={styles.profile} aria-hidden="true">
                  instagram.com/{account.display}
                </span>
              </span>
              <span className={styles.arrow} aria-hidden="true">
                ↗
              </span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
