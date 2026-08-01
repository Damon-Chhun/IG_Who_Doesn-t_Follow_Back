import { describe, it, expect } from "vitest";
import {
  buildCopyText,
  buildCsv,
  csvFilename,
} from "../../src/ui/exportFormats";
import type { Account } from "../../src/parse/analyze";

function account(handle: string, display = handle): Account {
  return {
    handle,
    display,
    href: `https://www.instagram.com/${encodeURIComponent(display)}/`,
  };
}

describe("buildCopyText (§7.3)", () => {
  it("joins display names with newlines", () => {
    expect(buildCopyText([account("a"), account("b"), account("c")])).toBe(
      "a\nb\nc",
    );
  });

  it("is empty for an empty list", () => {
    expect(buildCopyText([])).toBe("");
  });
});

describe("buildCsv — exact bytes for a known filtered list (§7.3)", () => {
  it("emits the header row plus one row per account", () => {
    const accounts = [account("alice"), account("bob")];
    expect(buildCsv(accounts)).toBe(
      "handle,display,profile_url\n" +
        "alice,alice,https://www.instagram.com/alice/\n" +
        "bob,bob,https://www.instagram.com/bob/",
    );
  });

  it("quotes a display name containing a comma", () => {
    const accounts = [account("weird", "last, first")];
    expect(buildCsv(accounts)).toBe(
      'handle,display,profile_url\nweird,"last, first",https://www.instagram.com/last%2C%20first/',
    );
  });

  it("doubles an internal quote and wraps the field", () => {
    const accounts = [account("quoter", 'say "hi"')];
    expect(buildCsv(accounts)).toBe(
      'handle,display,profile_url\nquoter,"say ""hi""",https://www.instagram.com/say%20%22hi%22/',
    );
  });

  it("is just the header row for an empty list", () => {
    expect(buildCsv([])).toBe("handle,display,profile_url");
  });
});

describe("csvFilename (§7.3)", () => {
  it("formats the non-followers filename from the local date", () => {
    expect(csvFilename("non-followers", new Date(2026, 7, 1))).toBe(
      "instagram-non-followers-2026-08-01.csv",
    );
  });

  it("formats the fans filename", () => {
    expect(csvFilename("fans", new Date(2026, 0, 9))).toBe(
      "instagram-fans-2026-01-09.csv",
    );
  });
});
