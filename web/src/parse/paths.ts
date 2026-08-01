/**
 * Which entries in the archive are the two lists — §4.2.
 *
 * Anchored and case-insensitive, with one optional leading path component so
 * that an export nested under a wrapper folder reads the same as one without.
 * Everything else in the archive is ignored entirely, including the four
 * third-shape files of §3.3 that share a directory with the lists.
 */

/** `followers.json`, `followers_1.json`, `followers_2.json`, … (§4.2). */
export const FOLLOWERS_PATH =
  /^(?:[^/]+\/)?connections\/followers_and_following\/followers(?:_\d+)?\.json$/i;

/** Exactly one of these is expected (§4.2). */
export const FOLLOWING_PATH =
  /^(?:[^/]+\/)?connections\/followers_and_following\/following\.json$/i;

/** The same two paths with `.html` in place of `.json` — §6 rule 3(a). */
export const FOLLOWERS_HTML_PATH =
  /^(?:[^/]+\/)?connections\/followers_and_following\/followers(?:_\d+)?\.html$/i;
export const FOLLOWING_HTML_PATH =
  /^(?:[^/]+\/)?connections\/followers_and_following\/following\.html$/i;

/** The category directory itself, any file within it — §6 rule 4. */
const CONNECTIONS_CATEGORY_PATH =
  /^(?:[^/]+\/)?connections\/followers_and_following\//i;

/**
 * A zip written on macOS carries an `__MACOSX/` tree of resource forks that
 * mirrors the real paths. The optional wrapper component in the patterns above
 * would happily accept those as the export itself, so they go first (§4.1).
 */
const RESOURCE_FORK = /^__MACOSX\//i;

export function isFollowersFile(name: string): boolean {
  return !RESOURCE_FORK.test(name) && FOLLOWERS_PATH.test(name);
}

export function isFollowingFile(name: string): boolean {
  return !RESOURCE_FORK.test(name) && FOLLOWING_PATH.test(name);
}

export function isFollowersHtmlFile(name: string): boolean {
  return !RESOURCE_FORK.test(name) && FOLLOWERS_HTML_PATH.test(name);
}

export function isFollowingHtmlFile(name: string): boolean {
  return !RESOURCE_FORK.test(name) && FOLLOWING_HTML_PATH.test(name);
}

/** The `unzip` filter predicate: true for the entries worth inflating (§5.2). */
export function isConnectionsFile(name: string): boolean {
  return isFollowersFile(name) || isFollowingFile(name);
}

/** True for anything under the connections category directory (§6 rule 4). */
export function isInConnectionsCategory(name: string): boolean {
  return !RESOURCE_FORK.test(name) && CONNECTIONS_CATEGORY_PATH.test(name);
}
