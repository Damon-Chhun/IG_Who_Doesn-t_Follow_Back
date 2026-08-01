/**
 * The §6 error taxonomy: eight classified failures, each with the canonical
 * §6.1 copy. `title`, `body`, and `fix` ship verbatim — this module is the
 * only place that spells them, so the UI never paraphrases. `detail` is the
 * one field built from real parse state; nothing here is guessed.
 */

export type FailureCode =
  | "EXPORT_TOO_LARGE"
  | "NOT_A_ZIP"
  | "HTML_EXPORT"
  | "CATEGORY_MISSING"
  | "FOLLOWING_LIST_MISSING"
  | "FOLLOWERS_LIST_MISSING"
  | "FILE_UNREADABLE"
  | "ROWS_UNREADABLE";

export interface Failure {
  code: FailureCode;
  /** Headline. */
  title: string;
  /** What happened, plain language. */
  body: string;
  /** The exact next step. */
  fix: string;
  /** Technical line: paths, counts. Rendered small, monospace (§7.5). */
  detail?: string;
  showGuideLink: boolean;
}

/**
 * A product decision sized from measured data, not a platform limit (§5.4).
 * The single source of truth for the guard — `analyze.ts`'s size check reads
 * this rather than carrying its own copy of the number.
 */
export const EXPORT_SIZE_LIMIT_BYTES = 500_000_000;

/**
 * Decimal (1000-based), so the constant above reads as the "500 MB" the copy
 * promises rather than as ~477 MiB.
 */
function formatBytes(bytes: number): string {
  const units = ["B", "KB", "MB", "GB", "TB"] as const;
  let value = bytes;
  let unit = 0;
  while (value >= 1000 && unit < units.length - 1) {
    value /= 1000;
    unit++;
  }
  const rounded = Math.round(value * 10) / 10;
  const formatted = Number.isInteger(rounded)
    ? rounded.toFixed(0)
    : rounded.toFixed(1);
  return `${formatted} ${units[unit]}`;
}

export function exportTooLarge(byteSize: number): Failure {
  return {
    code: "EXPORT_TOO_LARGE",
    title: "That file is too big to be a connections export",
    body: "This app reads the small Followers and following export — normally well under a megabyte. A file this size is a full export with your photos and videos in it, which the browser can’t open here.",
    fix: "Request a new export with only Followers and following ticked under Connections. It’s usually ready in minutes.",
    detail: `Selected file: ${formatBytes(byteSize)} · limit: ${formatBytes(EXPORT_SIZE_LIMIT_BYTES)}`,
    showGuideLink: true,
  };
}

export function notAZip(fileName: string, byteSize: number): Failure {
  return {
    code: "NOT_A_ZIP",
    title: "This file isn’t a readable zip",
    body: "The file couldn’t be opened as a zip archive. It may have been renamed, only partly downloaded, or unpacked already.",
    fix: "Pick the original .zip Instagram sent you — the filename looks like instagram-yourname-2026-07-31-abc123.zip. If you already unzipped it, download it again.",
    detail: `Selected file: ${fileName} · ${formatBytes(byteSize)}`,
    showGuideLink: false,
  };
}

/** `htmlPath` is whichever `.html` entry tripped rule 3(a) or 3(b) of §6. */
export function htmlExport(htmlPath: string): Failure {
  return {
    code: "HTML_EXPORT",
    title: "This export is in HTML format, not JSON",
    body: "Instagram can send your data as web pages or as JSON. This app reads the JSON version — the HTML one doesn’t contain the lists in a form it can compare.",
    fix: "Request the export again and set Format to JSON before submitting. Everything else stays the same.",
    detail: `Found ${htmlPath}, no connections JSON`,
    showGuideLink: true,
  };
}

export function categoryMissing(): Failure {
  return {
    code: "CATEGORY_MISSING",
    title: "This export doesn’t include your connections",
    body: "The zip opened fine, but there’s no Followers and following data in it — that category wasn’t included when the export was requested.",
    fix: "Request the export again and tick Followers and following under Connections.",
    detail: "No connections/followers_and_following/ in archive",
    showGuideLink: true,
  };
}

/**
 * `followersCount` is `null` when the present followers file(s) couldn't be
 * parsed for a row count — the detail then just omits the `(N entries)`
 * clause rather than guessing.
 */
export function followingListMissing(
  followersNames: string[],
  followersCount: number | null,
): Failure {
  const names = followersNames.join(" + ");
  const countClause =
    followersCount === null ? "" : ` (${followersCount} entries)`;
  return {
    code: "FOLLOWING_LIST_MISSING",
    title: "This export has your followers, but not who you follow",
    body: "Both lists are needed to answer the question. With only one, the result would look right and be wrong — so nothing is shown.",
    fix: "Request the export again with Followers and following ticked under Connections — the combined option, not Followers on its own.",
    detail: `${names} found${countClause} · following.json missing`,
    showGuideLink: true,
  };
}

export function followersListMissing(followingCount: number | null): Failure {
  const countClause =
    followingCount === null ? "" : ` (${followingCount} entries)`;
  return {
    code: "FOLLOWERS_LIST_MISSING",
    title: "This export has who you follow, but not your followers",
    body: "Without the followers list, every account you follow would look like it’s ignoring you. That would be wrong, so nothing is shown.",
    fix: "Request the export again with Followers and following ticked under Connections — the combined option, not Following on its own.",
    detail: `following.json found${countClause} · followers_*.json missing`,
    showGuideLink: true,
  };
}

/** `reason` names what specifically failed: a parse error, a shape mismatch, an unsupported compression method, or a duplicate match. */
export function fileUnreadable(path: string, reason: string): Failure {
  return {
    code: "FILE_UNREADABLE",
    title: "One of the connection files couldn’t be read",
    body: `${path} is in the export but isn’t valid JSON in the shape this app expects. Rather than guess at a partial answer, nothing is shown.`,
    fix: "Download the export again — the file may have been damaged in transit. If a fresh download does the same thing, Instagram has changed the format and this app needs updating.",
    detail: `${path} · ${reason}`,
    showGuideLink: false,
  };
}

export function rowsUnreadable(
  path: string,
  unreadable: number,
  total: number,
): Failure {
  return {
    code: "ROWS_UNREADABLE",
    title: "Some entries in this export couldn’t be read",
    body: `${unreadable} of ${total} entries in ${path} had no username in any expected place. Skipping them would quietly change the answer, so nothing is shown.`,
    fix: "Download the export again. If it repeats, Instagram has changed the format — please open an issue with the counts above.",
    detail: `${path} · ${unreadable} of ${total} rows had no title, value, or href`,
    showGuideLink: false,
  };
}
