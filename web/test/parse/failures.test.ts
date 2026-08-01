import { describe, it, expect } from "vitest";
import {
  exportTooLarge,
  notAZip,
  htmlExport,
  categoryMissing,
  followingListMissing,
  followersListMissing,
  fileUnreadable,
  rowsUnreadable,
  type FailureCode,
} from "../../src/parse/failures";

const ALL_CODES: FailureCode[] = [
  "EXPORT_TOO_LARGE",
  "NOT_A_ZIP",
  "HTML_EXPORT",
  "CATEGORY_MISSING",
  "FOLLOWING_LIST_MISSING",
  "FOLLOWERS_LIST_MISSING",
  "FILE_UNREADABLE",
  "ROWS_UNREADABLE",
];

describe("§6.1 canonical copy — every failure ships title/body/fix/showGuideLink", () => {
  const failures = [
    exportTooLarge(2_400_000_000),
    notAZip("notes.txt", 12_000),
    htmlExport("connections/followers_and_following/following.html"),
    categoryMissing(),
    followingListMissing(["followers_1.json"], 15),
    followersListMissing(415),
    fileUnreadable(
      "connections/followers_and_following/following.json",
      "Unexpected token < at position 0",
    ),
    rowsUnreadable(
      "connections/followers_and_following/following.json",
      3,
      415,
    ),
  ];

  it("covers all eight codes, no duplicates", () => {
    expect(failures.map((f) => f.code).sort()).toEqual([...ALL_CODES].sort());
  });

  it.each(failures)("$code has non-empty title, body, and fix", (failure) => {
    expect(failure.title.length).toBeGreaterThan(0);
    expect(failure.body.length).toBeGreaterThan(0);
    expect(failure.fix.length).toBeGreaterThan(0);
    expect(typeof failure.showGuideLink).toBe("boolean");
  });
});

describe("EXPORT_TOO_LARGE", () => {
  it("names the limit and the selected size", () => {
    const failure = exportTooLarge(2_400_000_000);
    expect(failure.detail).toBe("Selected file: 2.4 GB · limit: 500 MB");
    expect(failure.showGuideLink).toBe(true);
  });
});

describe("NOT_A_ZIP", () => {
  it("names the selected file", () => {
    const failure = notAZip("notes.txt", 12_000);
    expect(failure.detail).toBe("Selected file: notes.txt · 12 KB");
    expect(failure.showGuideLink).toBe(false);
  });
});

describe("FOLLOWING_LIST_MISSING", () => {
  it("names the followers file(s) found and their count", () => {
    const failure = followingListMissing(["followers_1.json"], 15);
    expect(failure.detail).toBe(
      "followers_1.json found (15 entries) · following.json missing",
    );
  });

  it("omits the count clause when it couldn't be determined", () => {
    const failure = followingListMissing(["followers_1.json"], null);
    expect(failure.detail).toBe(
      "followers_1.json found · following.json missing",
    );
  });
});

describe("FOLLOWERS_LIST_MISSING", () => {
  it("names following.json and its count", () => {
    const failure = followersListMissing(415);
    expect(failure.detail).toBe(
      "following.json found (415 entries) · followers_*.json missing",
    );
  });
});

describe("ROWS_UNREADABLE", () => {
  it("interpolates the count into both body and detail", () => {
    const failure = rowsUnreadable("following.json", 3, 415);
    expect(failure.body).toContain("3 of 415 entries in following.json");
    expect(failure.detail).toBe(
      "following.json · 3 of 415 rows had no title, value, or href",
    );
    expect(failure.showGuideLink).toBe(false);
  });
});

describe("FILE_UNREADABLE", () => {
  it("names the file in the body, and the reason in detail", () => {
    const failure = fileUnreadable(
      "following.json",
      "Unexpected token < at position 0",
    );
    expect(failure.body).toContain("following.json");
    expect(failure.detail).toBe(
      "following.json · Unexpected token < at position 0",
    );
  });
});
