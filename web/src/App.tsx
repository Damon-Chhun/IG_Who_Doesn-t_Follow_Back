import { AppShell } from "./ui/AppShell";
import styles from "./App.module.css";

/**
 * Scaffold only. The four states of §7.2 — idle, working, results, refusal —
 * and the parse pipeline behind them arrive in later slices. This renders the
 * frame, so the tokens and the build are verifiable today.
 */
export function App() {
  return (
    <AppShell>
      <div className={styles.scaffold}>
        <p className={styles.tag}>Scaffold</p>
        <p>
          Nothing is wired up yet. The file picker and the parser land next.
        </p>
      </div>
    </AppShell>
  );
}
