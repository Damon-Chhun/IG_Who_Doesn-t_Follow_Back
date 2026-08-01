/**
 * The no-network guard (§9.4).
 *
 * The app's promise is that the export never leaves the tab. A deployment that
 * fetches a font, a CDN chunk, an analytics beacon or an error report breaks
 * that promise even when it never touches the zip, so the built bundle is
 * allowed no absolute URLs at all beyond the handful named below.
 *
 * Run it with `npm run check:no-network` after a build. The scanning is
 * deliberately dumb — a text sweep, not a parse — because the thing it defends
 * against is a stray import nobody reviewed, and a dumb sweep sees those.
 */

import { readdir, readFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";

/**
 * @typedef {{ path: string, text: string }} BundleFile
 * @typedef {{ path: string, url: string }} Violation
 */

/**
 * Absolute URLs the bundle is allowed to contain. Each is a prefix ending at a
 * host boundary, so `https://www.instagram.com.evil.test/` cannot ride in on
 * the profile-link entry.
 *
 * - `www.instagram.com` — profile links the results list constructs (§7.4).
 *   Rendered as `href`s the user clicks; the app never fetches them.
 * - `accountscenter.instagram.com` — the one link in the export guide (§8).
 * - `www.w3.org` — XML and SVG namespace identifiers. They are names, not
 *   addresses; no user agent ever requests them.
 * - `reactjs.org` — React 18's `formatProdErrorMessage` concatenates this into
 *   the text of an error it throws ("visit … for the full message"). It is a
 *   string in an exception, not a request, and it ships with the pinned React
 *   version rather than with anything this repo writes.
 *
 * @type {readonly string[]}
 */
export const ALLOWED_URL_PREFIXES = [
  "https://www.instagram.com/",
  "https://accountscenter.instagram.com/",
  "http://www.w3.org/",
  "https://www.w3.org/",
  "https://reactjs.org/docs/error-decoder.html",
];

/** Text formats a network request can hide in. Binaries cannot be grepped. */
const SCANNED_EXTENSIONS = [".html", ".js", ".mjs", ".css", ".svg", ".json"];

/**
 * Absolute URLs, stopped at the delimiters that end one in HTML, CSS, JS or
 * JSON. Over-splitting is harmless: a truncated URL keeps its prefix, which is
 * all the allowlist looks at.
 */
const ABSOLUTE_URL = /https?:\/\/[^\s"'`\\<>()[\]{},;]+/gi;

/**
 * @param {string} path
 * @returns {boolean} whether the file is worth sweeping for URLs
 */
export function isScannableFile(path) {
  return SCANNED_EXTENSIONS.some((ext) => path.toLowerCase().endsWith(ext));
}

/**
 * @param {readonly BundleFile[]} files
 * @returns {Violation[]} one entry per distinct offending URL per file
 */
export function findDisallowedUrls(files) {
  /** @type {Violation[]} */
  const violations = [];

  for (const file of files) {
    const seen = new Set();
    for (const match of file.text.matchAll(ABSOLUTE_URL)) {
      const url = match[0];
      if (seen.has(url)) continue;
      seen.add(url);
      if (ALLOWED_URL_PREFIXES.some((prefix) => url.startsWith(prefix))) {
        continue;
      }
      violations.push({ path: file.path, url });
    }
  }

  return violations;
}

/**
 * Reads every scannable file under `dir`, with paths relative to it and
 * separators normalized so messages read the same on every platform.
 *
 * @param {string} dir
 * @returns {Promise<BundleFile[]>}
 */
export async function readBundleFiles(dir) {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true });
  /** @type {BundleFile[]} */
  const files = [];

  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const absolute = join(entry.parentPath, entry.name);
    const path = relative(dir, absolute).split(sep).join("/");
    if (!isScannableFile(path)) continue;
    files.push({ path, text: await readFile(absolute, "utf8") });
  }

  return files;
}

/**
 * @param {string} dir the build output directory to sweep
 * @returns {Promise<number>} a process exit code
 */
export async function checkBundle(dir) {
  let files;
  try {
    files = await readBundleFiles(dir);
  } catch (error) {
    console.error(
      `no-network guard: could not read ${dir} — run \`npm run build\` first.`,
    );
    console.error(String(error));
    return 1;
  }

  // An empty sweep is a broken guard, not a clean bill of health.
  if (files.length === 0) {
    console.error(`no-network guard: no scannable files under ${dir}.`);
    return 1;
  }

  const violations = findDisallowedUrls(files);
  if (violations.length > 0) {
    console.error(
      "no-network guard: the built bundle contains absolute URLs.\n" +
        "The app must make no runtime network requests of any kind (§9.4).\n",
    );
    for (const { path, url } of violations) {
      console.error(`  ${path}: ${url}`);
    }
    console.error(
      "\nIf one of these is genuinely never fetched, add it to " +
        "ALLOWED_URL_PREFIXES in scripts/no-network-guard.mjs with a reason.",
    );
    return 1;
  }

  console.log(
    `no-network guard: ${files.length} files swept, no disallowed URLs.`,
  );
  return 0;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  process.exitCode = await checkBundle(process.argv[2] ?? "dist");
}
