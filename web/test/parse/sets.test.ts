import { describe, it, expect } from "vitest";
import {
  buildAnalysis,
  compareHandles,
  sortAccounts,
} from "../../src/parse/sets";
import type { HandleIndex } from "../../src/parse/rows";

const index = (...displays: string[]): HandleIndex =>
  new Map(displays.map((display) => [display.toLowerCase(), display]));

const SOURCE = { fileName: "export.zip", byteSize: 147_000 };

describe("buildAnalysis — §4.5", () => {
  const analysis = buildAnalysis({
    following: index("alpha", "beta", "gamma", "delta"),
    followers: index("beta", "gamma", "zeta"),
    source: SOURCE,
  });

  it("splits following and followers into the two lists", () => {
    expect(analysis.nonFollowers.map((a) => a.handle)).toEqual([
      "alpha",
      "delta",
    ]);
    expect(analysis.fans.map((a) => a.handle)).toEqual(["zeta"]);
  });

  it("reports all five counts", () => {
    expect(analysis.counts).toEqual({
      following: 4,
      followers: 3,
      nonFollowers: 2,
      fans: 1,
      mutuals: 2,
    });
  });

  it("carries the source through unchanged", () => {
    expect(analysis.source).toEqual(SOURCE);
  });

  it("keeps the display form alongside the lower-cased handle", () => {
    const [first] = buildAnalysis({
      following: new Map([["username", "UserName"]]),
      followers: new Map(),
      source: SOURCE,
    }).nonFollowers;
    expect(first).toMatchObject({ handle: "username", display: "UserName" });
  });

  it("constructs the profile href rather than reading one", () => {
    const [first] = buildAnalysis({
      following: new Map([["someone", "Someone"]]),
      followers: new Map(),
      source: SOURCE,
    }).nonFollowers;
    expect(first?.href).toBe("https://www.instagram.com/Someone/");
  });

  it("percent-encodes a display form that isn't URL-safe", () => {
    const [first] = buildAnalysis({
      following: new Map([["🌙_moon", "🌙_Moon"]]),
      followers: new Map(),
      source: SOURCE,
    }).nonFollowers;
    expect(first?.href).toBe("https://www.instagram.com/%F0%9F%8C%99_Moon/");
  });

  it("treats a present-but-empty list as a legitimate zero, not an error (§4.6)", () => {
    const noFollowers = buildAnalysis({
      following: index("alpha", "beta"),
      followers: new Map(),
      source: SOURCE,
    });
    expect(noFollowers.counts).toEqual({
      following: 2,
      followers: 0,
      nonFollowers: 2,
      fans: 0,
      mutuals: 0,
    });

    const noFollowing = buildAnalysis({
      following: new Map(),
      followers: index("alpha"),
      source: SOURCE,
    });
    expect(noFollowing.counts.nonFollowers).toBe(0);
    expect(noFollowing.counts.fans).toBe(1);
  });
});

describe("sort order — Intl.Collator, numeric, base sensitivity (§4.5)", () => {
  // A fixed expected ordering, not a re-derivation of the comparator: numeric
  // so `user2` precedes `user10`, base sensitivity so accents tie and the
  // stable sort leaves tied handles in first-seen order.
  const INSERTION = [
    "user10",
    "andre",
    "user2",
    "émile",
    "user1",
    "ändre",
    "emile",
    "zebra",
  ];
  const EXPECTED = [
    "andre",
    "ändre",
    "émile",
    "emile",
    "user1",
    "user2",
    "user10",
    "zebra",
  ];

  it("orders a fixed list exactly", () => {
    const accounts = INSERTION.map((handle) => ({
      handle,
      display: handle,
      href: null,
    }));
    expect(sortAccounts(accounts).map((a) => a.handle)).toEqual(EXPECTED);
  });

  it("sorts numerically, not lexically", () => {
    expect(compareHandles("user2", "user10")).toBeLessThan(0);
  });

  it("ties accented and unaccented handles at base sensitivity", () => {
    expect(compareHandles("andre", "ändre")).toBe(0);
  });

  it("sorts both result lists", () => {
    const analysis = buildAnalysis({
      following: index("user10", "user2", "user1"),
      followers: index("fan10", "fan2"),
      source: SOURCE,
    });
    expect(analysis.nonFollowers.map((a) => a.handle)).toEqual([
      "user1",
      "user2",
      "user10",
    ]);
    expect(analysis.fans.map((a) => a.handle)).toEqual(["fan2", "fan10"]);
  });
});
