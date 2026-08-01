/**
 * The §7.4 avatar tile logic — deterministic, offline, no network. Framework-
 * free so the contrast test can exercise all 360 hues without touching React.
 */

/** Verbatim from §7.4: a simple rolling hash reduced into a hue. */
export function hue(handle: string): number {
  let h = 0;
  for (const c of handle) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h % 360;
}

/**
 * The first alphanumeric character of the display name, uppercased. A name
 * that's only punctuation or emoji falls back to its first code point (an
 * iteration by code point, not UTF-16 unit, so a surrogate-pair emoji isn't
 * split in half), and an empty name falls back to "?".
 */
export function avatarGlyph(display: string): string {
  for (const char of display) {
    if (/[a-z0-9]/i.test(char)) return char.toUpperCase();
  }
  const [first] = display;
  return first ?? "?";
}
