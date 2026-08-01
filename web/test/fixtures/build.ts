/**
 * Fixture zips, built at test time from the JSON under `src/` — §10.1.
 *
 * The sources are committed as readable JSON so a change to a fixture shows up
 * in a diff instead of as a new binary. The one committed zip,
 * `happy-path.zip`, is produced by this same builder and pinned byte-for-byte
 * by `test/parse/fixtures.test.ts`.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { zipSync } from "fflate";

const SRC_DIR = fileURLToPath(new URL("./src", import.meta.url));

/**
 * A fixed timestamp, given as local calendar fields. A zip stores DOS time,
 * which has no timezone, and fflate writes it from the local-time getters — so
 * a `Date` built from components is the only spelling that produces the same
 * bytes in CI as it does here.
 */
const MTIME = new Date(2026, 6, 31, 12, 0, 0);

/** Every file under `dir`, keyed by its path relative to `dir`. */
function readTree(dir: string, prefix = ""): Record<string, Uint8Array> {
  const files: Record<string, Uint8Array> = {};
  // Sorted, because readdir order is filesystem order and the committed zip
  // has to come out the same on every machine.
  for (const name of readdirSync(dir).sort()) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      Object.assign(files, readTree(full, `${prefix}${name}/`));
    } else {
      files[`${prefix}${name}`] = new Uint8Array(readFileSync(full));
    }
  }
  return files;
}

export interface ZipOptions {
  /** A wrapper folder to nest every entry under, as a full export may (§4.2). */
  prefix?: string;
  /** 0 stores entries uncompressed, which is what Instagram does (§5.2). */
  level?: 0 | 6;
}

/**
 * One zip from one or more source trees, merged in order — so `noise-files` is
 * `happy-path` plus the neighbours, with no second copy of the 415-row JSON.
 */
export function buildZip(
  sources: string[],
  options: ZipOptions = {},
): Uint8Array<ArrayBuffer> {
  const { prefix = "", level = 6 } = options;
  const files: Record<string, Uint8Array> = {};
  for (const source of sources) {
    Object.assign(files, readTree(join(SRC_DIR, source), prefix));
  }
  // Copied into an array backed by a plain `ArrayBuffer`: fflate's return type
  // allows a `SharedArrayBuffer`, which `File` will not take.
  return new Uint8Array(zipSync(files, { level, mtime: MTIME }));
}

/** The same zip as a `File`, which is what `analyzeExport` takes. */
export function fixtureFile(
  fileName: string,
  sources: string[],
  options: ZipOptions = {},
): File {
  return new File([buildZip(sources, options)], fileName, {
    type: "application/zip",
  });
}
