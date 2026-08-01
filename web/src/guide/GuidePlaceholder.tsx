import styles from "./GuidePlaceholder.module.css";

interface GuidePlaceholderProps {
  stepNumber: number;
  targetLabel: string;
  alt: string;
}

/**
 * The §8.3 stand-in for a real capture: flat shapes, obviously a diagram,
 * never an imitation of Instagram's own UI. A step swaps this out for a real
 * PNG by setting `imagePath` in `steps.ts` — this component doesn't change.
 */
export function GuidePlaceholder({
  stepNumber,
  targetLabel,
  alt,
}: GuidePlaceholderProps) {
  return (
    <svg
      className={styles.wireframe}
      viewBox="0 0 240 300"
      role="img"
      aria-label={alt}
    >
      <rect
        x="4"
        y="4"
        width="232"
        height="292"
        rx="16"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
      <rect
        x="20"
        y="24"
        width="160"
        height="10"
        rx="5"
        fill="currentColor"
        opacity="0.25"
      />
      <rect
        x="20"
        y="44"
        width="110"
        height="10"
        rx="5"
        fill="currentColor"
        opacity="0.25"
      />
      <rect
        x="20"
        y="130"
        width="200"
        height="40"
        rx="8"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
      />
      <text x="120" y="119" textAnchor="middle" fontSize="12" opacity="0.6">
        Step {stepNumber}
      </text>
      <text x="120" y="155" textAnchor="middle" fontSize="13" fontWeight="600">
        {targetLabel}
      </text>
    </svg>
  );
}
