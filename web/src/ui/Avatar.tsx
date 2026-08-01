import type { CSSProperties } from "react";
import { avatarGlyph, hue } from "./avatarMath";
import styles from "./Avatar.module.css";

interface AvatarProps {
  handle: string;
  display: string;
}

/**
 * The §7.4 hash-coloured tile. `aria-hidden` because the card's link text
 * already carries the username as the accessible name (§7.6) — the glyph
 * would just be a redundant single letter to a screen reader.
 */
export function Avatar({ handle, display }: AvatarProps) {
  const style = { "--h": hue(handle) } as CSSProperties;
  return (
    <div className={styles.tile} style={style} aria-hidden="true">
      {avatarGlyph(display)}
    </div>
  );
}
