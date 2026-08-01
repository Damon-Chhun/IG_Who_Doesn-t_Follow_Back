import type { Failure } from "../parse/analyze";
import styles from "./Refusal.module.css";

interface RefusalProps {
  failure: Failure;
  onReset: () => void;
}

/**
 * The §7.5 refusal card: uppercase tag, title, body, the fix in an inset box,
 * then actions — "Choose a different file" (primary) and, when
 * `showGuideLink`, "See export instructions" (ghost, a plain anchor to
 * `#how-to-export` so it works before the hash listener in `App` attaches).
 * `detail` renders last, small and monospace. This is the only thing on
 * screen in the refusal state — no empty grid, no zeroed counts.
 */
export function Refusal({ failure, onReset }: RefusalProps) {
  return (
    <div className={styles.card} role="alert">
      <p className={styles.tag}>Couldn&rsquo;t read that file</p>
      <h2 className={styles.title}>{failure.title}</h2>
      <p className={styles.body}>{failure.body}</p>
      <p className={styles.fix}>{failure.fix}</p>
      <div className={styles.actions}>
        <button type="button" className={styles.reset} onClick={onReset}>
          Choose a different file
        </button>
        {failure.showGuideLink && (
          <a className={styles.guideLink} href="#how-to-export">
            See export instructions
          </a>
        )}
      </div>
      {failure.detail && <p className={styles.detail}>{failure.detail}</p>}
    </div>
  );
}
