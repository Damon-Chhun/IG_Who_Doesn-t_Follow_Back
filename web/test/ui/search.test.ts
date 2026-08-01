import { describe, it, expect } from "vitest";
import { filterAccounts, lowercaseHandles } from "../../src/ui/search";
import type { Account } from "../../src/parse/analyze";

function account(handle: string): Account {
  return {
    handle,
    display: handle,
    href: `https://www.instagram.com/${handle}/`,
  };
}

const accounts = [
  account("Alice"),
  account("bob"),
  account("CARLA"),
  account("dave_2"),
];

describe("lowercaseHandles", () => {
  it("lowercases every handle, index-aligned", () => {
    expect(lowercaseHandles(accounts)).toEqual([
      "alice",
      "bob",
      "carla",
      "dave_2",
    ]);
  });
});

describe("filterAccounts (§7.3)", () => {
  it("returns every account for an empty query", () => {
    expect(filterAccounts(accounts, lowercaseHandles(accounts), "")).toEqual(
      accounts,
    );
  });

  it("returns every account for a whitespace-only query", () => {
    expect(filterAccounts(accounts, lowercaseHandles(accounts), "   ")).toEqual(
      accounts,
    );
  });

  it("matches case-insensitively against the handle", () => {
    expect(filterAccounts(accounts, lowercaseHandles(accounts), "AL")).toEqual([
      account("Alice"),
    ]);
  });

  it("matches a substring anywhere in the handle", () => {
    expect(
      filterAccounts(accounts, lowercaseHandles(accounts), "ve_2"),
    ).toEqual([account("dave_2")]);
  });

  it("returns nothing when no handle matches", () => {
    expect(filterAccounts(accounts, lowercaseHandles(accounts), "xyz")).toEqual(
      [],
    );
  });
});
