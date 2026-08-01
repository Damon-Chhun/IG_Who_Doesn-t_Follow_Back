// @vitest-environment node
// Builds its fixture zips from JSON on disk, so it wants Node's
// `import.meta.url` rather than jsdom's. `File` is global in Node 20+.
import { describe, it, expect } from "vitest";
import {
  analyzeExport,
  readMatchedEntries,
  type ParseOutcome,
} from "../../src/parse/analyze";
import { fixtureFile } from "../fixtures/build";
import { compareHandles } from "../../src/parse/sets";
import type { Analysis } from "../../src/parse/sets";
import type { Failure, FailureCode } from "../../src/parse/failures";

const EXPORT_NAME = "instagram-fixture-2026-07-31-abc123.zip";

/** `analyzeExport` never throws (§4) — every test unwraps a `ParseOutcome`. */
function expectOk(outcome: ParseOutcome): Analysis {
  if (!outcome.ok) {
    throw new Error(
      `expected ok, got failure ${outcome.failure.code}: ${outcome.failure.detail}`,
    );
  }
  return outcome.result;
}

function expectFailure(outcome: ParseOutcome): Failure {
  if (outcome.ok) {
    throw new Error("expected a refusal, got a result");
  }
  return outcome.failure;
}

/** Everything about a result except where the bytes came from. */
const listsAndCounts = (a: Analysis) => ({
  nonFollowers: a.nonFollowers,
  fans: a.fans,
  counts: a.counts,
});

describe("happy-path — the shape of the real export (§10.2)", () => {
  it("reports 312 non-followers, 9 fans, 103 mutuals", async () => {
    const result = expectOk(
      await analyzeExport(fixtureFile(EXPORT_NAME, ["happy-path"])),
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
    const result = expectOk(
      await analyzeExport(fixtureFile(EXPORT_NAME, ["happy-path"])),
    );
    expect(result.counts.following).toBe(415);
    expect(result.counts.following).not.toBe(0);
  });

  it("records the source file", async () => {
    const file = fixtureFile(EXPORT_NAME, ["happy-path"]);
    const result = expectOk(await analyzeExport(file));
    expect(result.source).toEqual({
      fileName: EXPORT_NAME,
      byteSize: file.size,
    });
  });

  it("sorts both lists and builds every href", async () => {
    const result = expectOk(
      await analyzeExport(fixtureFile(EXPORT_NAME, ["happy-path"])),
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
    const result = expectOk(
      await analyzeExport(fixtureFile(EXPORT_NAME, ["split-followers"])),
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
    const result = expectOk(
      await analyzeExport(fixtureFile(EXPORT_NAME, ["title-and-value"])),
    );
    expect(result.counts.following).toBe(7);
    expect([
      ...result.nonFollowers.map((a) => a.handle),
      ...result.fans.map((a) => a.handle),
    ]).toEqual([
      "café_owner",
      "malformed_href_row",
      "rule_one_title",
      "rule_three_href",
      "rule_three_trimmed",
      "second_entry_value",
    ]);
  });

  it("never lets an href from the export become the profile link", async () => {
    const result = expectOk(
      await analyzeExport(fixtureFile(EXPORT_NAME, ["title-and-value"])),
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
    const result = expectOk(
      await analyzeExport(fixtureFile(EXPORT_NAME, ["case-and-unicode"])),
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
    const result = expectOk(
      await analyzeExport(fixtureFile(EXPORT_NAME, ["case-and-unicode"])),
    );
    const account = result.nonFollowers.find((a) => a.handle === "at_prefixed");
    expect(account?.display).toBe("at_prefixed");
    expect(account?.href).toBe("https://www.instagram.com/at_prefixed/");
  });
});

describe("noise-files — the neighbours are never counted (§3.3)", () => {
  it("gives a result identical to happy-path", async () => {
    const clean = expectOk(
      await analyzeExport(fixtureFile(EXPORT_NAME, ["happy-path"])),
    );
    const noisy = expectOk(
      await analyzeExport(fixtureFile(EXPORT_NAME, ["happy-path", "noise"])),
    );
    expect(listsAndCounts(noisy)).toEqual(listsAndCounts(clean));
  });
});

describe("stored-entries — compression method 0, as Instagram ships (§5.2)", () => {
  it("gives a result identical to happy-path", async () => {
    const clean = expectOk(
      await analyzeExport(fixtureFile(EXPORT_NAME, ["happy-path"])),
    );
    const stored = expectOk(
      await analyzeExport(
        fixtureFile(EXPORT_NAME, ["happy-path"], { level: 0 }),
      ),
    );
    expect(listsAndCounts(stored)).toEqual(listsAndCounts(clean));
  });
});

describe("wrapper-folder — one optional leading component (§4.2)", () => {
  it("gives a result identical to happy-path", async () => {
    const clean = expectOk(
      await analyzeExport(fixtureFile(EXPORT_NAME, ["happy-path"])),
    );
    const nested = expectOk(
      await analyzeExport(
        fixtureFile(EXPORT_NAME, ["happy-path"], {
          prefix: "instagram-user-2026-07-31-abc123/",
        }),
      ),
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
    // The filter still sees every name, which is how the §6 classifier tells
    // a missing category from a missing list without a second pass (§4.1).
    expect(entryNames).toHaveLength(7);
  });
});

describe("§4.6 — a legitimate zero is not an error", () => {
  it("empty-following: valid, empty non-followers, every follower a fan", async () => {
    const result = expectOk(
      await analyzeExport(fixtureFile(EXPORT_NAME, ["empty-following"])),
    );
    expect(result.counts.following).toBe(0);
    expect(result.counts.nonFollowers).toBe(0);
    expect(result.counts.followers).toBeGreaterThan(0);
    expect(result.counts.fans).toBe(result.counts.followers);
  });

  it("empty-followers: valid, every followed account a non-follower", async () => {
    const result = expectOk(
      await analyzeExport(fixtureFile(EXPORT_NAME, ["empty-followers"])),
    );
    expect(result.counts.followers).toBe(0);
    expect(result.counts.fans).toBe(0);
    expect(result.counts.following).toBeGreaterThan(0);
    expect(result.counts.nonFollowers).toBe(result.counts.following);
  });
});

describe("§6 error taxonomy — the eight failure codes", () => {
  const expectCode = async (
    sources: string[],
    code: FailureCode,
    options?: Parameters<typeof fixtureFile>[2],
  ) => {
    const failure = expectFailure(
      await analyzeExport(fixtureFile(EXPORT_NAME, sources, options)),
    );
    expect(failure.code).toBe(code);
    return failure;
  };

  it("missing-following → FOLLOWING_LIST_MISSING", async () => {
    const failure = await expectCode(
      ["missing-following"],
      "FOLLOWING_LIST_MISSING",
    );
    expect(failure.showGuideLink).toBe(true);
    expect(failure.detail).toContain("following.json missing");
  });

  it("missing-followers → FOLLOWERS_LIST_MISSING", async () => {
    const failure = await expectCode(
      ["missing-followers"],
      "FOLLOWERS_LIST_MISSING",
    );
    expect(failure.showGuideLink).toBe(true);
    expect(failure.detail).toContain("followers_*.json missing");
  });

  it("html-export (rule 3a) → HTML_EXPORT", async () => {
    const failure = await expectCode(["html-export"], "HTML_EXPORT");
    expect(failure.detail).toContain("connections/followers_and_following/");
    expect(failure.detail).toContain(".html");
  });

  it("html-only (rule 3b) → HTML_EXPORT", async () => {
    await expectCode(["html-only"], "HTML_EXPORT");
  });

  it("stray-html → a normal result, not a refusal", async () => {
    const outcome = await analyzeExport(
      fixtureFile(EXPORT_NAME, ["happy-path", "stray-html"]),
    );
    expect(outcome.ok).toBe(true);
  });

  it("no-connections → CATEGORY_MISSING", async () => {
    await expectCode(["no-connections"], "CATEGORY_MISSING");
  });

  it("corrupt-json → FILE_UNREADABLE", async () => {
    const failure = await expectCode(["corrupt-json"], "FILE_UNREADABLE");
    expect(failure.showGuideLink).toBe(false);
    expect(failure.detail).toContain("following.json");
  });

  it("bad-shape → FILE_UNREADABLE", async () => {
    await expectCode(["bad-shape"], "FILE_UNREADABLE");
  });

  it("unreadable-rows → ROWS_UNREADABLE, detail reads 3 of 415", async () => {
    const failure = await expectCode(["unreadable-rows"], "ROWS_UNREADABLE");
    expect(failure.detail).toBe(
      "connections/followers_and_following/following.json · 3 of 415 rows had no title, value, or href",
    );
    expect(failure.body).toContain("3 of 415");
  });

  it("category-neighbors-only → CATEGORY_MISSING, not a crash on an empty following list", async () => {
    // The category directory is present (so rule 4's literal "no path starts
    // with connections/followers_and_following/" doesn't fire) but neither
    // followers nor following matched — only a §3.3 neighbour file is there.
    // No real Instagram export produces this shape, but a hand-crafted zip
    // could, and it must still refuse rather than read `followingNames[0]`
    // as `undefined`.
    await expectCode(["category-neighbors-only"], "CATEGORY_MISSING");
  });

  it("not-a-zip → NOT_A_ZIP", async () => {
    const notAZip = new File(["not a zip"], "notes.txt", {
      type: "text/plain",
    });
    const outcome = await analyzeExport(notAZip);
    const failure = expectFailure(outcome);
    expect(failure.code).toBe("NOT_A_ZIP");
    expect(failure.showGuideLink).toBe(false);
  });

  it("oversize → EXPORT_TOO_LARGE, without reading bytes", async () => {
    let readBytes = false;
    const oversize = {
      name: "instagram-full-export.zip",
      size: 6e8,
      arrayBuffer: async () => {
        readBytes = true;
        return new ArrayBuffer(0);
      },
    } as unknown as File;

    const failure = expectFailure(await analyzeExport(oversize));
    expect(failure.code).toBe("EXPORT_TOO_LARGE");
    expect(readBytes).toBe(false);
    expect(failure.detail).toContain("500 MB");
  });

  it("unreadable-file → EXPORT_TOO_LARGE, proving the catch doesn't key on RangeError", async () => {
    const unreadable = {
      name: "instagram-export.zip",
      size: 1_000_000,
      arrayBuffer: () =>
        Promise.reject(new DOMException("blob unreadable", "NotReadableError")),
    } as unknown as File;

    const failure = expectFailure(await analyzeExport(unreadable));
    expect(failure.code).toBe("EXPORT_TOO_LARGE");
  });
});
