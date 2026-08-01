import { describe, it, expect } from "vitest";
import {
  isFollowersFile,
  isFollowingFile,
  isConnectionsFile,
} from "../../src/parse/paths";

const BASE = "connections/followers_and_following";
const WRAPPER = "instagram-user-2026-07-31-abc123";

describe("isFollowersFile", () => {
  it.each([
    `${BASE}/followers.json`,
    `${BASE}/followers_1.json`,
    `${BASE}/followers_12.json`,
    `${WRAPPER}/${BASE}/followers_1.json`,
    "CONNECTIONS/FOLLOWERS_AND_FOLLOWING/Followers_1.JSON",
  ])("matches %s", (name) => {
    expect(isFollowersFile(name)).toBe(true);
  });

  it.each([
    `${BASE}/following.json`,
    `${BASE}/followers_1.html`,
    `${BASE}/followers_a.json`,
    `${BASE}/followers_1.json.bak`,
    `${BASE}/my_followers_1.json`,
    "followers_1.json",
    `a/b/${BASE}/followers_1.json`,
  ])("does not match %s", (name) => {
    expect(isFollowersFile(name)).toBe(false);
  });
});

describe("isFollowingFile", () => {
  it.each([
    `${BASE}/following.json`,
    `${WRAPPER}/${BASE}/following.json`,
    "Connections/Followers_And_Following/following.JSON",
  ])("matches %s", (name) => {
    expect(isFollowingFile(name)).toBe(true);
  });

  it.each([
    `${BASE}/followers_1.json`,
    `${BASE}/following_1.json`,
    `${BASE}/following.html`,
    `x${BASE}/following.json`,
  ])("does not match %s", (name) => {
    expect(isFollowingFile(name)).toBe(false);
  });
});

describe("isConnectionsFile", () => {
  // §3.3 — the four third-shape files sit in the same directory and must never
  // be counted. A prefix test would let `follow_requests_you've_received.json`
  // through; the apostrophe in that name must not choke the matcher either.
  it.each([
    `${BASE}/close_friends.json`,
    `${BASE}/recently_unfollowed_profiles.json`,
    `${BASE}/recent_follow_requests.json`,
    `${BASE}/follow_requests_you've_received.json`,
    "connections/contacts/synced_contacts.json",
  ])("rejects the neighbour %s", (name) => {
    expect(isConnectionsFile(name)).toBe(false);
  });

  it("rejects directory entries", () => {
    expect(isConnectionsFile(`${BASE}/`)).toBe(false);
    expect(isConnectionsFile("connections/")).toBe(false);
  });

  it("rejects __MACOSX resource forks, which the wrapper slot would admit", () => {
    expect(isConnectionsFile(`__MACOSX/${BASE}/following.json`)).toBe(false);
    expect(isConnectionsFile(`__MACOSX/${BASE}/followers_1.json`)).toBe(false);
  });

  it("accepts either list", () => {
    expect(isConnectionsFile(`${BASE}/following.json`)).toBe(true);
    expect(isConnectionsFile(`${BASE}/followers_1.json`)).toBe(true);
  });
});
