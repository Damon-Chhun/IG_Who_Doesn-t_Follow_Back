// @vitest-environment node
// Reads Avatar.module.css off disk (see test/tokens.test.ts for the same
// pattern) so the contrast assertion tracks the real formula rather than a
// copy of the numbers that could quietly drift from it.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { avatarGlyph, hue } from "../../src/ui/avatarMath";

const css = readFileSync(
  new URL("../../src/ui/Avatar.module.css", import.meta.url),
  "utf8",
);

/** In source order: light background, light foreground, dark background, dark foreground. */
const pairs = [...css.matchAll(/hsl\(var\(--h\)\s*(\d+)%\s*(\d+)%\)/g)].map(
  ([, s, l]) => ({ s: Number(s), l: Number(l) }),
);
if (pairs.length !== 4) {
  throw new Error(
    `expected 4 hsl(var(--h) …) pairs in Avatar.module.css, found ${pairs.length}`,
  );
}
const lightBg = pairs[0]!;
const lightFg = pairs[1]!;
const darkBg = pairs[2]!;
const darkFg = pairs[3]!;

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  s /= 100;
  l /= 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) =>
    l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)];
}

function linearize(channel: number): number {
  return channel <= 0.03928
    ? channel / 12.92
    : Math.pow((channel + 0.055) / 1.055, 2.4);
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
}

/** WCAG 2.x contrast ratio, 1 (identical) to 21 (black on white). */
function contrast(
  a: [number, number, number],
  b: [number, number, number],
): number {
  const lumA = relativeLuminance(a);
  const lumB = relativeLuminance(b);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

const HUES = Array.from({ length: 360 }, (_, h) => h);

describe("Avatar contrast (§7.4, §10.3)", () => {
  it.each(HUES)("clears 4.5:1 at hue %i in light mode", (h) => {
    const bg = hslToRgb(h, lightBg.s, lightBg.l);
    const fg = hslToRgb(h, lightFg.s, lightFg.l);
    expect(contrast(bg, fg)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(HUES)("clears 4.5:1 at hue %i in dark mode", (h) => {
    const bg = hslToRgb(h, darkBg.s, darkBg.l);
    const fg = hslToRgb(h, darkFg.s, darkFg.l);
    expect(contrast(bg, fg)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("hue (§7.4)", () => {
  it("is deterministic for the same handle", () => {
    expect(hue("wander.fox")).toBe(hue("wander.fox"));
  });

  it("always falls in [0, 360)", () => {
    for (const handle of ["a", "wander.fox42", "", "😀", "UPPER_CASE"]) {
      const h = hue(handle);
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThan(360);
    }
  });
});

describe("avatarGlyph (§7.4)", () => {
  it("uppercases the first alphanumeric character", () => {
    expect(avatarGlyph("wander.fox")).toBe("W");
    expect(avatarGlyph("_north42")).toBe("N");
  });

  it("falls back to the first code point when there's no alphanumeric", () => {
    expect(avatarGlyph("😀")).toBe("😀");
    expect(avatarGlyph("...")).toBe(".");
  });

  it("falls back to '?' for an empty display name", () => {
    expect(avatarGlyph("")).toBe("?");
  });
});
