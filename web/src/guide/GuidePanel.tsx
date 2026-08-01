import { CONDENSED_STEPS } from "./steps";
import styles from "./GuidePanel.module.css";

/**
 * The idle-screen half of §8's "one source of truth, three surfaces" — the
 * condensed six steps, no images (§8.1). "See full instructions" both
 * navigates to `#how-to-export` and, since that's a plain anchor, works even
 * before any hash listener has attached.
 */
export function GuidePanel() {
  return (
    <div className={styles.panel}>
      <p className={styles.title}>Getting the right export</p>
      <p className={styles.lede}>
        Request the small, JSON, connections-only export — it&rsquo;s usually
        ready in minutes. A full export can take days, and this app can&rsquo;t
        open it.
      </p>
      <ol className={styles.list}>
        {CONDENSED_STEPS.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <a className={styles.link} href="#how-to-export">
        See full instructions
      </a>
    </div>
  );
}
