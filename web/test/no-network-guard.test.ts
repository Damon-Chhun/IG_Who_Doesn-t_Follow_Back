import { describe, it, expect } from "vitest";
import {
  ALLOWED_URL_PREFIXES,
  findDisallowedUrls,
  isScannableFile,
} from "../scripts/no-network-guard.mjs";

/**
 * The app's promise is that the export never leaves the tab (§1.3), and the
 * deployment makes zero runtime requests of any kind (§9.4). This guard is what
 * keeps a stray import from quietly breaking that promise later, so its own
 * behaviour is pinned here rather than trusted.
 */
describe("findDisallowedUrls", () => {
  it("finds nothing in a bundle with no absolute URLs", () => {
    expect(
      findDisallowedUrls([
        { path: "assets/index.js", text: 'const a=fetch("./data.json")' },
      ]),
    ).toEqual([]);
  });

  it("flags a CDN script src", () => {
    expect(
      findDisallowedUrls([
        {
          path: "index.html",
          text: '<script src="https://cdn.example.com/lib.js"></script>',
        },
      ]),
    ).toEqual([{ path: "index.html", url: "https://cdn.example.com/lib.js" }]);
  });

  it("flags a font import in CSS", () => {
    const found = findDisallowedUrls([
      {
        path: "assets/index.css",
        text: "@import url(https://fonts.googleapis.com/css2?family=Inter);",
      },
    ]);
    expect(found).toHaveLength(1);
    expect(found[0]?.url).toContain("fonts.googleapis.com");
  });

  it("flags an analytics beacon even when it is http", () => {
    const found = findDisallowedUrls([
      {
        path: "assets/index.js",
        text: 'navigator.sendBeacon("http://t.io/x")',
      },
    ]);
    expect(found).toEqual([{ path: "assets/index.js", url: "http://t.io/x" }]);
  });

  it("allows the constructed Instagram profile link prefix", () => {
    expect(
      findDisallowedUrls([
        {
          path: "assets/index.js",
          text: 'const href="https://www.instagram.com/"+handle+"/"',
        },
      ]),
    ).toEqual([]);
  });

  it("allows the guide's accountscenter reference", () => {
    expect(
      findDisallowedUrls([
        {
          path: "assets/index.js",
          text: '"https://accountscenter.instagram.com/info_and_permissions/"',
        },
      ]),
    ).toEqual([]);
  });

  it("allows XML namespace identifiers, which are names and never fetched", () => {
    expect(
      findDisallowedUrls([
        {
          path: "assets/avatar.svg",
          text: '<svg xmlns="http://www.w3.org/2000/svg"></svg>',
        },
      ]),
    ).toEqual([]);
  });

  // A protocol-relative URL is a request too — it just inherits the page's
  // scheme. Matching only `http(s)://` would wave it straight through.
  it("flags a protocol-relative script src", () => {
    const found = findDisallowedUrls([
      { path: "index.html", text: '<script src="//cdn.example.com/lib.js">' },
    ]);
    expect(found).toEqual([
      { path: "index.html", url: "//cdn.example.com/lib.js" },
    ]);
  });

  it("flags a protocol-relative URL in CSS and in a JS string", () => {
    const found = findDisallowedUrls([
      { path: "a.css", text: "@import url(//fonts.example.com/i.css);" },
      { path: "b.js", text: 'import("//cdn.example.com/chunk.js")' },
    ]);
    expect(found.map((v) => v.path)).toEqual(["a.css", "b.js"]);
  });

  it("does not mistake a comment or a bare path for a protocol-relative URL", () => {
    expect(
      findDisallowedUrls([
        {
          path: "a.js",
          text: '// a comment about foo.bar\nconst p="/assets/"',
        },
        { path: "b.js", text: 'const empty="//"' },
      ]),
    ).toEqual([]);
  });

  it("does not let a lookalike host ride in on an allowed prefix", () => {
    const found = findDisallowedUrls([
      {
        path: "assets/index.js",
        text: '"https://www.instagram.com.evil.test/steal"',
      },
    ]);
    expect(found).toHaveLength(1);
  });

  it("reports every offending file, not just the first", () => {
    const found = findDisallowedUrls([
      { path: "a.js", text: '"https://a.test/x"' },
      { path: "b.css", text: "url(https://b.test/y)" },
    ]);
    expect(found.map((v) => v.path)).toEqual(["a.js", "b.css"]);
  });

  it("reports a URL once per file however often it repeats", () => {
    const found = findDisallowedUrls([
      { path: "a.js", text: '"https://a.test/x" "https://a.test/x"' },
    ]);
    expect(found).toEqual([{ path: "a.js", url: "https://a.test/x" }]);
  });

  // A prefix that stopped mid-host would let `instagram.com.evil.test` through,
  // so every entry has to run past its host into the path.
  it("keeps every allowed prefix anchored past a host boundary", () => {
    for (const prefix of ALLOWED_URL_PREFIXES) {
      expect(prefix.startsWith(`${new URL(prefix).origin}/`)).toBe(true);
    }
  });
});

describe("isScannableFile", () => {
  it("scans the text formats a request can hide in", () => {
    for (const path of [
      "index.html",
      "assets/index-a1b2.js",
      "assets/index-a1b2.css",
      "guide/step-one.svg",
      "manifest.json",
      "site.webmanifest",
      "sitemap.xml",
    ]) {
      expect(isScannableFile(path)).toBe(true);
    }
  });

  it("skips binaries, which cannot be usefully grepped", () => {
    for (const path of ["guide/step-one.png", "fonts/inter.woff2"]) {
      expect(isScannableFile(path)).toBe(false);
    }
  });
});
