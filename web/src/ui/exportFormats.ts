import type { Account } from "../parse/analyze";

/** Newline-separated display names, the shape §7.3's copy button writes to the clipboard. */
export function buildCopyText(accounts: Account[]): string {
  return accounts.map((account) => account.display).join("\n");
}

/** RFC4180 quoting — a display name can legitimately contain a comma or a quote. */
function csvField(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/** `handle,display,profile_url` with a header row, §7.3. */
export function buildCsv(accounts: Account[]): string {
  const rows = accounts.map((account) =>
    [account.handle, account.display, account.href ?? ""]
      .map(csvField)
      .join(","),
  );
  return ["handle,display,profile_url", ...rows].join("\n");
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/** `instagram-non-followers-YYYY-MM-DD.csv` / the fans equivalent, from the local date (§7.3). */
export function csvFilename(
  list: "non-followers" | "fans",
  date: Date,
): string {
  const y = date.getFullYear();
  const m = pad(date.getMonth() + 1);
  const d = pad(date.getDate());
  return `instagram-${list}-${y}-${m}-${d}.csv`;
}
