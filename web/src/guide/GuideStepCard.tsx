import { GuideText } from "./GuideText";
import { GuidePlaceholder } from "./GuidePlaceholder";
import type { GuideStep } from "./steps";
import styles from "./GuideStepCard.module.css";

interface GuideStepCardProps {
  step: GuideStep;
  stepNumber: number;
}

/**
 * One numbered step of the full guide (§8.4): step text left, image right on
 * wide screens, stacked below. The image slot is a real screenshot once
 * `step.imagePath` is set, and a wireframe placeholder until then (§8.3).
 */
export function GuideStepCard({ step, stepNumber }: GuideStepCardProps) {
  return (
    <li className={styles.step}>
      <p className={styles.text}>
        <GuideText text={step.text} />
      </p>
      <div className={styles.imageCard}>
        {step.imagePath ? (
          <img src={step.imagePath} alt={step.alt} loading="lazy" />
        ) : (
          <GuidePlaceholder
            stepNumber={stepNumber}
            targetLabel={step.targetLabel}
            alt={step.alt}
          />
        )}
      </div>
    </li>
  );
}
