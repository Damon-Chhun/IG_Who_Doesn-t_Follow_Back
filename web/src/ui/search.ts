import type { Account } from "../parse/analyze";

/**
 * One lowercase pass per list, not per keystroke (§7.7). Index-aligned with
 * the account array it was built from.
 */
export function lowercaseHandles(accounts: Account[]): string[] {
  return accounts.map((account) => account.handle.toLowerCase());
}

/** Case-insensitive substring match on the handle, against the precomputed array. */
export function filterAccounts(
  accounts: Account[],
  lowercaseHandlesIndex: string[],
  query: string,
): Account[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return accounts;

  const matches: Account[] = [];
  for (let i = 0; i < accounts.length; i++) {
    if (lowercaseHandlesIndex[i]!.includes(needle)) matches.push(accounts[i]!);
  }
  return matches;
}
