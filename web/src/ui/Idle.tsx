import { useId, useRef, type ChangeEvent } from "react";
import styles from "./Idle.module.css";

interface IdleProps {
  onFileSelected: (file: File) => void;
}

/**
 * The idle state (§7.2). A real `<input type="file">` sits under the visible
 * card so it stays focusable and keyboard-operable (§7.6) even though the
 * label and button are what a pointer user sees. Document-wide drag-and-drop
 * lives in `App` — it has to catch a drop anywhere, not just over this card.
 */
export function Idle({ onFileSelected }: IdleProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Cleared so picking the same file twice in a row still fires a change.
    event.target.value = "";
    if (file) onFileSelected(file);
  }

  return (
    <div className={styles.card}>
      <p className={styles.glyph} aria-hidden="true">
        ⇪
      </p>
      <label className={styles.label} htmlFor={inputId}>
        Choose your export .zip
      </label>
      <input
        ref={inputRef}
        id={inputId}
        className={styles.input}
        type="file"
        accept=".zip"
        onChange={handleChange}
      />
      <button
        type="button"
        className={styles.browse}
        onClick={() => inputRef.current?.click()}
      >
        Browse files
      </button>
      <p className={styles.lock}>
        No upload, no login. The file is read in your browser and never leaves
        this device.
      </p>
    </div>
  );
}
