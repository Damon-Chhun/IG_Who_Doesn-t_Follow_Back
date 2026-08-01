// @vitest-environment node
// Reads tokens.css off disk, so it wants Node's `import.meta.url`, not jsdom's.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

/**
 * The §7.1 token table, verbatim. Every token ships a light and a dark value;
 * a missing dark override reads as "correct in light, subtly wrong in dark",
 * which is exactly the kind of thing nobody notices until it's shipped.
 */
const TOKENS: Record<string, { light: string; dark: string }> = {
  "--bg": { light: "#fbfbfa", dark: "#131311" },
  "--surface": { light: "#ffffff", dark: "#1c1c19" },
  "--line": { light: "#e7e5e0", dark: "#302f2b" },
  "--ink": { light: "#171614", dark: "#f2f0ec" },
  "--ink-2": { light: "#6d6a63", dark: "#a5a29a" },
  "--ink-3": { light: "#9b978e", dark: "#75726b" },
  "--accent": { light: "#2f5d50", dark: "#7fc5ae" },
  "--accent-soft": { light: "#e8f0ed", dark: "#1f2f2a" },
  "--danger": { light: "#8a3324", dark: "#e8907c" },
  "--danger-soft": { light: "#fbeae6", dark: "#2e1e1a" },
};

const css = readFileSync(new URL("../src/tokens.css", import.meta.url), "utf8");

/**
 * The body of the first `{…}` block starting at `from`, brace-matched — so a
 * token declared *outside* the block it is supposed to be in can't pass by
 * being somewhere later in the file.
 */
function blockAfter(source: string, from: number, what: string): string {
  const open = source.indexOf("{", from);
  if (from < 0 || open < 0) throw new Error(`tokens.css has no ${what}`);
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    if (source[i] === "{") depth++;
    else if (source[i] === "}" && --depth === 0)
      return source.slice(open + 1, i);
  }
  throw new Error(`tokens.css has an unclosed ${what}`);
}

const DARK_QUERY = "@media (prefers-color-scheme: dark)";

describe("design tokens", () => {
  const light = blockAfter(css, css.indexOf(":root"), ":root block");
  const darkQuery = blockAfter(
    css,
    css.indexOf(DARK_QUERY),
    DARK_QUERY + " block",
  );
  const dark = blockAfter(
    darkQuery,
    darkQuery.indexOf(":root"),
    "dark :root block",
  );

  it.each(Object.entries(TOKENS))(
    "defines %s in both themes",
    (token, values) => {
      expect(light).toContain(`${token}: ${values.light}`);
      expect(dark).toContain(`${token}: ${values.dark}`);
    },
  );
});
