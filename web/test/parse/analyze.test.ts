// @vitest-environment node
// Builds its fixture zips from JSON on disk, so it wants Node's
// `import.meta.url` rather than jsdom's. `File` is global in Node 20+.
import { describe, it, expect } from "vitest";
import { analyzeExport, readMatchedEntries } from "../../src/parse/analyze";
import { fixtureFile } from "../fixtures/build";
import { compareHandles } from "../../src/parse/sets";
import type { Analysis } from "../../src/parse/sets";

const EXPORT_NAME = "instagram-fixture-2026-07-31-abc123.zip";

/** Everything about a result except where the bytes came from. */
const listsAndCounts = (a: Analysis) => ({
  nonFollowers: a.nonFollowers,
  fans: a.fans,
  counts: a.counts,
});

describe("happy-path — the shape of the real export (§10.2)", () => {
  it("reports 312 non-followers, 9 fans, 103 mutuals", async () => {
    const result = await analyzeExport(
      fixtureFile(EXPORT_NAME, ["happy-path"]),
    );
    expect(result.counts).toEqual({
      following: 415,
      followers: 112,
      nonFollowers: 312,
      fans: 9,
      mutuals: 103,
    });
    expect(result.nonFollowers).toHaveLength(312);
    expect(result.fans).toHaveLength(9);
  });

  it("parses following.json's title shape — the §3.4 bug cannot recur", async () => {
    // `unfollowers.py` reads only `string_list_data[].value`, which this file
    // does not have, and so reports `0 of 0` on exactly this input.
    const result = await analyzeExport(
      fixtureFile(EXPORT_NAME, ["happy-path"]),
    );
    expect(result.counts.following).toBe(415);
    expect(result.counts.following).not.toBe(0);
  });

  it("records the source file", async () => {
    const file = fixtureFile(EXPORT_NAME, ["happy-path"]);
    const result = await analyzeExport(file);
    expect(result.source).toEqual({
      fileName: EXPORT_NAME,
      byteSize: file.size,
    });
  });

  it("sorts both lists and builds every href", async () => {
    const result = await analyzeExport(
      fixtureFile(EXPORT_NAME, ["happy-path"]),
    );
    const handles = result.nonFollowers.map((a) => a.handle);
    expect([...handles].sort(compareHandles)).toEqual(handles);
    for (const account of result.nonFollowers) {
      expect(account.href).toBe(
        `https://www.instagram.com/${encodeURIComponent(account.display)}/`,
      );
    }
  });
});

describe("split-followers — followers_1 and followers_2 union (§4.2)", () => {
  it("unions without double-counting a handle in both files", async () => {
    const result = await analyzeExport(
      fixtureFile(EXPORT_NAME, ["split-followers"]),
    );
    expect(result.counts).toEqual({
      following: 5,
      followers: 5,
      nonFollowers: 2,
      fans: 2,
      mutuals: 3,
    });
    expect(result.nonFollowers.map((a) => a.handle)).toEqual([
      "delta_four",
      "epsilon_five",
    ]);
    expect(result.fans.map((a) => a.handle)).toEqual(["eta_seven", "zeta_six"]);
  });
});

describe("title-and-value — all three extraction rules (§4.3)", () => {
  it("resolves every row, whichever rule it needs", async () => {
    const result = await analyzeExport(
      fixtureFile(EXPORT_NAME, ["title-and-value"]),
    );
    expect(result.counts.following).toBe(7);
    expect([
      ...result.nonFollowers.map((a) => a.handle),
      ...result.fans.map((a) => a.handle),
    ]).toEqual([
      "caf\u00e9_owner",
      "malformed_href_row",
      "rule_one_title",
      "rule_three_href",
      "rule_three_trimmed",
      "second_entry_value",
    ]);
  });

  it("never lets an href from the export become the profile link", async () => {
    const result = await analyzeExport(
      fixtureFile(EXPORT_NAME, ["title-and-value"]),
    );
    // This row's href in the fixture is `javascript:alert(1)`.
    const row = result.nonFollowers.find(
      (a) => a.handle === "malformed_href_row",
    );
    expect(row?.href).toBe("https://www.instagram.com/malformed_href_row/");
  });
});

describe("case-and-unicode — one handle per account (§4.4)", () => {
  it("folds case and normalization, and keeps the first-seen display", async () => {
    const result = await analyzeExport(
      fixtureFile(EXPORT_NAME, ["case-and-unicode"]),
    );
    expect(result.counts).toEqual({
      following: 5,
      followers: 3,
      nonFollowers: 3,
      fans: 1,
      mutuals: 2,
    });
    // The collator puts symbols ahead of letters, so the emoji handle leads.
    expect(result.nonFollowers.map((a) => a.handle)).toEqual([
      "\u{1F319}_moon_child",
      "at_prefixed",
      "istanbul_cat",
    ]);
    expect(result.fans.map((a) => a.display)).toEqual(["solo_fan"]);
  });

  it("strips the leading @ from the display form as well as the handle", async () => {
    const result = await analyzeExport(
      fixtureFile(EXPORT_NAME, ["case-and-unicode"]),
    );
    const account = result.nonFollowers.find((a) => a.handle === "at_prefixed");
    expect(account?.display).toBe("at_prefixed");
    expect(account?.href).toBe("https://www.instagram.com/at_prefixed/");
  });
});

describe("noise-files — the neighbours are never counted (§3.3)", () => {
  it("gives a result identical to happy-path", async () => {
    const clean = await analyzeExport(fixtureFile(EXPORT_NAME, ["happy-path"]));
    const noisy = await analyzeExport(
      fixtureFile(EXPORT_NAME, ["happy-path", "noise"]),
    );
    expect(listsAndCounts(noisy)).toEqual(listsAndCounts(clean));
  });
});

describe("stored-entries — compression method 0, as Instagram ships (§5.2)", () => {
  it("gives a result identical to happy-path", async () => {
    const clean = await analyzeExport(fixtureFile(EXPORT_NAME, ["happy-path"]));
    const stored = await analyzeExport(
      fixtureFile(EXPORT_NAME, ["happy-path"], { level: 0 }),
    );
    expect(listsAndCounts(stored)).toEqual(listsAndCounts(clean));
  });
});

describe("wrapper-folder — one optional leading component (§4.2)", () => {
  it("gives a result identical to happy-path", async () => {
    const clean = await analyzeExport(fixtureFile(EXPORT_NAME, ["happy-path"]));
    const nested = await analyzeExport(
      fixtureFile(EXPORT_NAME, ["happy-path"], {
        prefix: "instagram-user-2026-07-31-abc123/",
      }),
    );
    expect(listsAndCounts(nested)).toEqual(listsAndCounts(clean));
  });
});

describe("the filter runs before any inflation (§5.2)", () => {
  it("hands back only the matched entries", async () => {
    const file = fixtureFile(EXPORT_NAME, ["happy-path", "noise"]);
    const { matched, entryNames } = await readMatchedEntries(
      new Uint8Array(await file.arrayBuffer()),
    );
    expect(Object.keys(matched).sort()).toEqual([
      "connections/followers_and_following/followers_1.json",
      "connections/followers_and_following/following.json",
    ]);
    // The filter still sees every name, which is how #13 will tell a missing
    // category from a missing list without a second pass (§4.1).
    expect(entryNames).toHaveLength(7);
  });
});
