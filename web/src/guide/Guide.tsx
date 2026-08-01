import { useRef, useState, type KeyboardEvent } from "react";
import { GuideText } from "./GuideText";
import { GuideStepCard } from "./GuideStepCard";
import {
  PLATFORMS,
  PLATFORM_BY_ID,
  CRITICAL_SETTINGS,
  EXPECTATIONS,
  CLOSING_NOTE,
  type GuidePlatform,
} from "./steps";
import styles from "./Guide.module.css";

interface GuideProps {
  onClose: () => void;
}

/**
 * The full guide (§8.1, §8.4), deep-linkable at `#how-to-export` via the
 * hash listener in `App`. Mobile/desktop are a `role="tablist"` — mobile is
 * the default tab, the choice resets every time the guide is reopened rather
 * than persisting (§8.4).
 */
export function Guide({ onClose }: GuideProps) {
  const [activeId, setActiveId] = useState<GuidePlatform["id"]>("mobile");
  const tabRefs = useRef(new Map<GuidePlatform["id"], HTMLButtonElement>());

  function focusAndSelect(id: GuidePlatform["id"]) {
    setActiveId(id);
    tabRefs.current.get(id)?.focus();
  }

  function handleTabKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const index = PLATFORMS.findIndex((platform) => platform.id === activeId);
    const delta = event.key === "ArrowRight" ? 1 : -1;
    const next =
      PLATFORMS[(index + delta + PLATFORMS.length) % PLATFORMS.length];
    if (next) focusAndSelect(next.id);
  }

  const active = PLATFORM_BY_ID[activeId];

  return (
    <div className={styles.guide}>
      <button type="button" className={styles.back} onClick={onClose}>
        ← Back
      </button>
      <h2 className={styles.title}>How to get the right export</h2>
      <p className={styles.expectations}>
        <GuideText text={EXPECTATIONS} />
      </p>
      <div className={styles.callout}>
        <p className={styles.calloutTitle}>Three settings that matter</p>
        <ul className={styles.calloutList}>
          {CRITICAL_SETTINGS.map((setting) => (
            <li key={setting}>
              <GuideText text={setting} />
            </li>
          ))}
        </ul>
      </div>
      <div
        role="tablist"
        aria-label="Export path"
        className={styles.tablist}
        onKeyDown={handleTabKeyDown}
      >
        {PLATFORMS.map((platform) => (
          <button
            key={platform.id}
            ref={(el) => {
              if (el) tabRefs.current.set(platform.id, el);
              else tabRefs.current.delete(platform.id);
            }}
            type="button"
            role="tab"
            id={`guide-tab-${platform.id}`}
            aria-selected={platform.id === activeId}
            aria-controls={`guide-panel-${platform.id}`}
            tabIndex={platform.id === activeId ? 0 : -1}
            className={styles.tab}
            onClick={() => focusAndSelect(platform.id)}
          >
            {platform.label}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        id={`guide-panel-${active.id}`}
        aria-labelledby={`guide-tab-${active.id}`}
      >
        <ol className={styles.steps}>
          {active.steps.map((step, index) => (
            <GuideStepCard key={step.text} step={step} stepNumber={index + 1} />
          ))}
        </ol>
      </div>
      <p className={styles.closingNote}>{CLOSING_NOTE}</p>
    </div>
  );
}
