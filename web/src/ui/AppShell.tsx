import type { ReactNode } from "react";
import styles from "./AppShell.module.css";

interface AppShellProps {
  children?: ReactNode;
}

/**
 * The page frame every state sits in — idle, working, results, refusal (§7.2).
 * It owns the masthead and the content width; it knows nothing about state.
 */
export function AppShell({ children }: AppShellProps) {
  return (
    <div className={styles.wrap}>
      <header>
        <h1 className={styles.title}>Who doesn&rsquo;t follow you back</h1>
        <p className={styles.sub}>
          Read your Instagram export in this tab. Nothing is uploaded.
        </p>
      </header>
      <main className={styles.main}>{children}</main>
    </div>
  );
}
