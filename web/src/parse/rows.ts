/**
 * Getting a username out of one export row — §4.3 and §4.4.
 *
 * This is the file the whole project turns on. `followers_N.json` carries the
 * username in `string_list_data[].value` with an empty `title`; `following.json`
 * carries it in `title` and its `string_list_data` entries have no `value` key
 * at all. Reading only `.value` is what makes `unfollowers.py` report `0 of 0`
 * on a complete, valid export (§3.4).
 */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function nonEmpty(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

/**
 * The last non-empty segment of an href's path, query string and trailing
 * slash gone, percent-decoded. Rule 3 of §4.3 — the last resort, for rows that
 * carry neither a title nor a value.
 */
function hrefTail(href: string): string | null {
  let path: string;
  try {
    // Parsing as a URL is what keeps the host out of the answer: the path of
    // `https://www.instagram.com/` is `/`, which has no segment to take.
    path = new URL(href).pathname;
  } catch {
    // A relative href has no origin to parse. Take it as a bare path.
    path = href.split("?")[0] ?? "";
  }
  const segments = path.split("/").filter((segment) => segment !== "");
  const last = segments[segments.length - 1];
  if (last === undefined) return null;
  let decoded: string;
  try {
    decoded = decodeURIComponent(last);
  } catch {
    // A stray `%` is not a reason to lose an otherwise readable username.
    decoded = last;
  }
  return nonEmpty(decoded);
}

/**
 * The username as the export spells it, or `null` if the row carries none.
 * The three rules of §4.3 in order; the first that yields a non-empty string
 * wins. A `null` here is what #13 will classify as `ROWS_UNREADABLE`.
 */
export function extractRawHandle(row: unknown): string | null {
  if (!isRecord(row)) return null;

  const title = nonEmpty(row.title);
  if (title !== null) return title;

  const entries = Array.isArray(row.string_list_data)
    ? row.string_list_data
    : [];

  for (const entry of entries) {
    if (!isRecord(entry)) continue;
    const value = nonEmpty(entry.value);
    if (value !== null) return value;
  }

  for (const entry of entries) {
    if (!isRecord(entry)) continue;
    if (typeof entry.href !== "string") continue;
    const tail = hrefTail(entry.href);
    if (tail !== null) return tail;
  }

  return null;
}

/**
 * The display name: the raw username NFC-normalized, with a leading `@`
 * stripped, trimmed — everything §4.4 does except the lower-casing. This is
 * the "first-seen original form" the results list renders and the profile
 * link is built from.
 */
export function toDisplay(raw: string): string {
  const normalized = raw.normalize("NFC").trim();
  const stripped = normalized.startsWith("@")
    ? normalized.slice(1)
    : normalized;
  return stripped.trim();
}

/**
 * The set key (§4.4). `toLowerCase`, never `toLocaleLowerCase` — the latter
 * maps `I` to a dotless `ı` in a Turkish locale, which would split one account
 * into two for those users and nobody else.
 */
export function toHandle(raw: string): string {
  return toDisplay(raw).toLowerCase();
}

/** Handle → the display form first seen for it. Insertion-ordered (§4.4). */
export type HandleIndex = Map<string, string>;

/**
 * One file's rows folded into a handle index. Pass `into` to union a split
 * `followers_1.json` / `followers_2.json` pair without double-counting a
 * handle that appears in both (§4.2).
 *
 * Duplicates are not an error — the first display form wins and the later one
 * is dropped. Rows that yield no handle are counted rather than skipped: a
 * silent skip is exactly the failure mode this project exists to prevent, and
 * the count is what #13 turns into `ROWS_UNREADABLE`.
 */
export function indexRows(
  rows: readonly unknown[],
  into: HandleIndex = new Map(),
): { index: HandleIndex; unreadable: number } {
  let unreadable = 0;
  for (const row of rows) {
    const raw = extractRawHandle(row);
    if (raw === null) {
      unreadable++;
      continue;
    }
    const handle = toHandle(raw);
    if (handle === "") {
      unreadable++;
      continue;
    }
    if (!into.has(handle)) into.set(handle, toDisplay(raw));
  }
  return { index: into, unreadable };
}
