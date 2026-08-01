/**
 * The set difference at the heart of the app — §4.5.
 *
 * Two handle indexes in, the two sorted lists and the five counts out. No zip,
 * no JSON, no React: given the indexes, this is arithmetic.
 */
import type { HandleIndex } from "./rows";

export interface Account {
  handle: string;
  display: string;
  /**
   * Always constructed from the display form, never read from the export, so
   * a malformed `href` in the file cannot produce a bad link. Nullable because
   * §4.5 says so; no rule withholds a link today.
   */
  href: string | null;
}

export interface Analysis {
  /** Following minus followers — the primary result. */
  nonFollowers: Account[];
  /** Followers minus following. */
  fans: Account[];
  counts: {
    following: number;
    followers: number;
    nonFollowers: number;
    fans: number;
    mutuals: number;
  };
  source: { fileName: string; byteSize: number };
}

/**
 * Numeric so `user2` precedes `user10`; base sensitivity so accents and case
 * don't scatter otherwise-adjacent names. Built once — constructing a collator
 * per comparison is the usual way this ends up quadratic-feeling on 7,500 rows
 * (§7.7).
 */
const collator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: "base",
});

export function compareHandles(a: string, b: string): number {
  return collator.compare(a, b);
}

/**
 * Ascending by handle. `Array.prototype.sort` is stable, so handles the
 * collator considers equal keep their first-seen order.
 */
export function sortAccounts(accounts: Account[]): Account[] {
  return accounts.sort((a, b) => compareHandles(a.handle, b.handle));
}

function toAccount(handle: string, display: string): Account {
  return {
    handle,
    display,
    href: `https://www.instagram.com/${encodeURIComponent(display)}/`,
  };
}

/** Everything in `from` whose handle is absent from `exclude`, sorted. */
function difference(from: HandleIndex, exclude: HandleIndex): Account[] {
  const accounts: Account[] = [];
  for (const [handle, display] of from) {
    if (!exclude.has(handle)) accounts.push(toAccount(handle, display));
  }
  return sortAccounts(accounts);
}

export function buildAnalysis(input: {
  following: HandleIndex;
  followers: HandleIndex;
  source: { fileName: string; byteSize: number };
}): Analysis {
  const { following, followers, source } = input;
  const nonFollowers = difference(following, followers);
  const fans = difference(followers, following);
  return {
    nonFollowers,
    fans,
    counts: {
      following: following.size,
      followers: followers.size,
      nonFollowers: nonFollowers.length,
      fans: fans.length,
      // Whatever is in `following` and isn't a non-follower is in both.
      mutuals: following.size - nonFollowers.length,
    },
    source,
  };
}
