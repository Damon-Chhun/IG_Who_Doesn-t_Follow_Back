/**
 * `analyzeExport` — the seam the whole app sits on (§4).
 *
 * A connections-only export zip in, either the §4.5 `Analysis` or a
 * classified §6 `Failure` out. Framework-free: nothing here imports React,
 * and nothing above here needs to know that the input was a zip.
 *
 * `analyzeExport` never throws — every internal failure, from a bad file all
 * the way down to an unreadable row, is caught and mapped to a `Failure`
 * (§6). Checks run in the §6 order; the first that fires wins and later
 * checks do not run.
 */
import { unzip } from "fflate";
import {
  isFollowersFile,
  isFollowingFile,
  isFollowersHtmlFile,
  isFollowingHtmlFile,
  isConnectionsFile,
  isInConnectionsCategory,
} from "./paths";
import { indexRows, type HandleIndex } from "./rows";
import { buildAnalysis, type Analysis } from "./sets";
import {
  exportTooLarge,
  notAZip,
  htmlExport,
  categoryMissing,
  followingListMissing,
  followersListMissing,
  fileUnreadable,
  rowsUnreadable,
  EXPORT_SIZE_LIMIT_BYTES,
  type Failure,
} from "./failures";

export type { Account, Analysis } from "./sets";
export type { Failure, FailureCode } from "./failures";

export type ParseOutcome =
  { ok: true; result: Analysis } | { ok: false; failure: Failure };

export interface MatchedEntries {
  /** Only the entries matching §4.2, inflated. */
  matched: Record<string, Uint8Array>;
  /** Every name in the archive, matched or not. */
  entryNames: string[];
}

/**
 * The archive's two lists, and nothing else.
 *
 * fflate calls `filter` during the central-directory walk, before an entry's
 * data is touched — decompression sits inside the `if (filter(...))` branch —
 * so a rejected entry is never inflated and never copied (§5.2). That is also
 * the only place the full name list is visible without a second pass, so it is
 * recorded here as a side effect for the §6 rules 3 and 4 below.
 */
export function readMatchedEntries(bytes: Uint8Array): Promise<MatchedEntries> {
  const entryNames: string[] = [];
  return new Promise((resolve, reject) => {
    unzip(
      bytes,
      {
        filter: (entry) => {
          entryNames.push(entry.name);
          // Directory entries carry no data and would decode to an empty file.
          return !entry.name.endsWith("/") && isConnectionsFile(entry.name);
        },
      },
      (err, matched) => {
        if (err) reject(err);
        else resolve({ matched, entryNames });
      },
    );
  });
}

/** Fatal, so a file that is not UTF-8 fails loudly rather than as mojibake. */
const utf8 = new TextDecoder("utf-8", { fatal: true });

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

type Result<T> = { ok: true; value: T } | { ok: false; failure: Failure };
type Extracted = Result<unknown[]>;

/** §4.1 step 6: decode + parse. Any throw becomes `FILE_UNREADABLE`. */
function decodeJson(name: string, bytes: Uint8Array): Result<unknown> {
  try {
    return { ok: true, value: JSON.parse(utf8.decode(bytes)) };
  } catch (cause) {
    const reason = cause instanceof Error ? cause.message : String(cause);
    return { ok: false, failure: fileUnreadable(name, reason) };
  }
}

/** `followers_N.json` is a bare array (§4.3). */
function followerRows(name: string, parsed: unknown): Extracted {
  if (!Array.isArray(parsed)) {
    return {
      ok: false,
      failure: fileUnreadable(
        name,
        "not the expected array of follower entries",
      ),
    };
  }
  return { ok: true, value: parsed };
}

/**
 * `following.json` wraps its array in `relationships_following` (§4.3). A
 * bare array is accepted defensively — the export schema moved — but only
 * when its elements still look like rows; a bare array of plain strings is
 * a wrong shape, not a drifted one, and is refused rather than handed row by
 * row to §4.3 extraction.
 */
function followingRows(name: string, parsed: unknown): Extracted {
  if (Array.isArray(parsed)) {
    if (parsed.length > 0 && !parsed.every(isRecord)) {
      return {
        ok: false,
        failure: fileUnreadable(name, "not the expected array of row objects"),
      };
    }
    console.warn(
      `${name} is a bare array, not an object with relationships_following — ` +
        `the export schema may have drifted (§4.3)`,
    );
    return { ok: true, value: parsed };
  }
  if (isRecord(parsed) && Array.isArray(parsed["relationships_following"])) {
    return { ok: true, value: parsed["relationships_following"] };
  }
  return {
    ok: false,
    failure: fileUnreadable(name, "has no relationships_following array"),
  };
}

/** §4.1 steps 6-7 combined: decode, then apply the file's row-shape rule. */
function decodeAndExtract(
  name: string,
  bytes: Uint8Array,
  extract: (name: string, parsed: unknown) => Extracted,
): Extracted {
  const decoded = decodeJson(name, bytes);
  if (!decoded.ok) return decoded;
  return extract(name, decoded.value);
}

/**
 * A best-effort row count for the `(N entries)` clause in the §6.1
 * `*_LIST_MISSING` detail lines — `null` when the present file can't be
 * parsed, so the detail just omits the clause rather than guessing.
 */
function countRowsSafely(
  name: string,
  bytes: Uint8Array,
  extract: (name: string, parsed: unknown) => Extracted,
): number | null {
  const rows = decodeAndExtract(name, bytes, extract);
  return rows.ok ? rows.value.length : null;
}

/** Zero tolerance, by design: a skipped row quietly changes the answer (§4.1). */
function checkRows(
  name: string,
  unreadable: number,
  total: number,
): Failure | null {
  return unreadable > 0 ? rowsUnreadable(name, unreadable, total) : null;
}

export async function analyzeExport(file: File): Promise<ParseOutcome> {
  // 1. Size guard, checked before any bytes are read.
  if (file.size > EXPORT_SIZE_LIMIT_BYTES) {
    return { ok: false, failure: exportTooLarge(file.size) };
  }

  // 2. Read. Any rejection maps to EXPORT_TOO_LARGE without inspecting the
  // error — the rejection value is engine-specific (§5.4): Chrome rejects
  // with a `NotReadableError` `DOMException`, not a `RangeError`.
  let buffer: ArrayBuffer;
  try {
    buffer = await file.arrayBuffer();
  } catch {
    return { ok: false, failure: exportTooLarge(file.size) };
  }
  const bytes = new Uint8Array(buffer);

  // 3. Signature.
  if (bytes.length < 2 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
    return { ok: false, failure: notAZip(file.name, file.size) };
  }

  // 4. Entry list. A failure to read the archive structure (fflate error
  // code 13, "invalid zip data") also means this isn't a real zip.
  let entries: MatchedEntries;
  try {
    entries = await readMatchedEntries(bytes);
  } catch {
    return { ok: false, failure: notAZip(file.name, file.size) };
  }
  const { matched, entryNames } = entries;

  // Sorted, so `followers_1.json` is read before `followers_2.json` whatever
  // order the archive happens to list them in — which decides, for a handle in
  // both, whose display form is the first-seen one (§4.4).
  const names = Object.keys(matched).sort();
  const followersNames = names.filter(isFollowersFile);
  const followingNames = names.filter(isFollowingFile);

  // 5. Classify what was found.
  if (followersNames.length === 0 && followingNames.length === 0) {
    const realEntries = entryNames.filter((name) => !name.endsWith("/"));

    const htmlAtConnectionsPath = realEntries.find(
      (name) => isFollowersHtmlFile(name) || isFollowingHtmlFile(name),
    );
    if (htmlAtConnectionsPath) {
      return { ok: false, failure: htmlExport(htmlAtConnectionsPath) };
    }

    const hasJson = realEntries.some((name) => /\.json$/i.test(name));
    if (!hasJson) {
      const firstHtml = realEntries.find((name) => /\.html$/i.test(name));
      if (firstHtml) return { ok: false, failure: htmlExport(firstHtml) };
    }

    const hasCategory = realEntries.some((name) =>
      isInConnectionsCategory(name),
    );
    if (!hasCategory) return { ok: false, failure: categoryMissing() };
  }

  if (followersNames.length > 0 && followingNames.length === 0) {
    let followersCount: number | null = 0;
    for (const name of followersNames) {
      const count = countRowsSafely(name, matched[name]!, followerRows);
      if (count === null) {
        followersCount = null;
        break;
      }
      followersCount += count;
    }
    return {
      ok: false,
      failure: followingListMissing(followersNames, followersCount),
    };
  }

  if (followingNames.length > 0 && followersNames.length === 0) {
    const followingCount = countRowsSafely(
      followingNames[0]!,
      matched[followingNames[0]!]!,
      followingRows,
    );
    return { ok: false, failure: followersListMissing(followingCount) };
  }

  // Neither list matched, yet the category directory is present — e.g. only
  // the §3.3 neighbour files are there. Rules 3/4 above don't catch this
  // because a path *does* start with the category prefix, and rules 5/6 both
  // require at least one match. A real Instagram export never produces this
  // shape (the category ships all its files or none), but a hand-crafted or
  // corrupted zip could, and falling through would read `followingNames[0]`
  // as `undefined`.
  if (followingNames.length === 0) {
    return { ok: false, failure: categoryMissing() };
  }

  if (followingNames.length > 1) {
    return {
      ok: false,
      failure: fileUnreadable(
        "following.json",
        `matched ${followingNames.length} times`,
      ),
    };
  }

  // 6-7. Decode + parse, extract handles.
  const followers: HandleIndex = new Map();
  for (const name of followersNames) {
    const rows = decodeAndExtract(name, matched[name]!, followerRows);
    if (!rows.ok) return { ok: false, failure: rows.failure };
    const { unreadable } = indexRows(rows.value, followers);
    const failure = checkRows(name, unreadable, rows.value.length);
    if (failure) return { ok: false, failure };
  }

  const followingName = followingNames[0]!;
  const followingRowsResult = decodeAndExtract(
    followingName,
    matched[followingName]!,
    followingRows,
  );
  if (!followingRowsResult.ok) {
    return { ok: false, failure: followingRowsResult.failure };
  }
  const { index: following, unreadable } = indexRows(followingRowsResult.value);
  const followingFailure = checkRows(
    followingName,
    unreadable,
    followingRowsResult.value.length,
  );
  if (followingFailure) return { ok: false, failure: followingFailure };

  // 8. Compute.
  return {
    ok: true,
    result: buildAnalysis({
      following,
      followers,
      source: { fileName: file.name, byteSize: file.size },
    }),
  };
}
