/**
 * `analyzeExport` — the seam the whole app sits on (§4).
 *
 * A connections-only export zip in, the §4.5 `Analysis` out. Framework-free:
 * nothing here imports React, and nothing above here needs to know that the
 * input was a zip.
 *
 * **Scope note.** This slice implements the happy paths. Bad input throws, with
 * a message naming what was wrong; #13 wraps this in the §6 refusal taxonomy
 * and turns each throw into a classified `Failure` with user-facing copy. The
 * size guard, the `PK` signature check, and the eight failure codes arrive with
 * it. Until then a caller should assume `analyzeExport` can reject.
 */
import { unzip } from "fflate";
import { isFollowersFile, isFollowingFile, isConnectionsFile } from "./paths";
import { indexRows, type HandleIndex } from "./rows";
import { buildAnalysis, type Analysis } from "./sets";

export type { Account, Analysis } from "./sets";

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
 * recorded here as a side effect; #13's `CATEGORY_MISSING` and `HTML_EXPORT`
 * rules need it (§4.1).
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

function parseJson(name: string, bytes: Uint8Array): unknown {
  try {
    return JSON.parse(utf8.decode(bytes));
  } catch (cause) {
    throw new Error(`${name} is not readable JSON`, { cause });
  }
}

/** `followers_N.json` is a bare array (§4.3). */
function followerRows(name: string, parsed: unknown): unknown[] {
  if (!Array.isArray(parsed)) {
    throw new Error(`${name} is not the expected array of follower entries`);
  }
  return parsed;
}

/** `following.json` wraps its array in `relationships_following` (§4.3). */
function followingRows(name: string, parsed: unknown): unknown[] {
  if (Array.isArray(parsed)) {
    // Accepted defensively: a bare array here means the export shape moved.
    console.warn(
      `${name} is a bare array, not an object with relationships_following — ` +
        `the export schema may have drifted (§4.3)`,
    );
    return parsed;
  }
  if (typeof parsed === "object" && parsed !== null) {
    const wrapped = (parsed as Record<string, unknown>)[
      "relationships_following"
    ];
    if (Array.isArray(wrapped)) return wrapped;
  }
  throw new Error(`${name} has no relationships_following array`);
}

/** Zero tolerance, by design: a skipped row quietly changes the answer (§4.1). */
function rejectUnreadableRows(name: string, unreadable: number, total: number) {
  if (unreadable > 0) {
    throw new Error(
      `${name}: ${unreadable} of ${total} rows had no title, value, or href`,
    );
  }
}

export async function analyzeExport(file: File): Promise<Analysis> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const { matched } = await readMatchedEntries(bytes);

  // Sorted, so `followers_1.json` is read before `followers_2.json` whatever
  // order the archive happens to list them in — which decides, for a handle in
  // both, whose display form is the first-seen one (§4.4).
  const names = Object.keys(matched).sort();
  const followersNames = names.filter(isFollowersFile);
  const followingNames = names.filter(isFollowingFile);

  if (followingNames.length === 0) {
    throw new Error("This export has no following.json");
  }
  if (followingNames.length > 1) {
    throw new Error(
      `This export has ${followingNames.length} following.json files`,
    );
  }
  if (followersNames.length === 0) {
    throw new Error("This export has no followers_*.json");
  }

  const followers: HandleIndex = new Map();
  for (const name of followersNames) {
    const rows = followerRows(name, parseJson(name, matched[name]!));
    const { unreadable } = indexRows(rows, followers);
    rejectUnreadableRows(name, unreadable, rows.length);
  }

  const followingName = followingNames[0]!;
  const rows = followingRows(
    followingName,
    parseJson(followingName, matched[followingName]!),
  );
  const { index: following, unreadable } = indexRows(rows);
  rejectUnreadableRows(followingName, unreadable, rows.length);

  return buildAnalysis({
    following,
    followers,
    source: { fileName: file.name, byteSize: file.size },
  });
}
