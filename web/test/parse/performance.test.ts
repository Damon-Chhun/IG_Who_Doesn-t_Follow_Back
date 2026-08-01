// @vitest-environment node
// Builds its zip in memory from Node, like the other fixture-driven tests.
import { describe, it, expect } from "vitest";
import { zipSync, strToU8 } from "fflate";
import { analyzeExport } from "../../src/parse/analyze";

/**
 * The Instagram following cap is 7,500, so that is the design ceiling (§7.7).
 * A generous wall-clock budget: this is here to catch an accidental O(n²) —
 * a collator built per comparison, or a linear scan per handle — not to police
 * milliseconds on shared CI hardware.
 */
const CEILING = 7_500;

function syntheticExport(): File {
  const following = {
    relationships_following: Array.from({ length: CEILING }, (_, i) => ({
      title: `synthetic_account_${i}`,
      media_list_data: [],
      string_list_data: [
        {
          href: `https://www.instagram.com/synthetic_account_${i}`,
          timestamp: 1735689600 + i,
        },
      ],
    })),
  };
  // Half of them follow back, so both lists are large.
  const followers = Array.from({ length: CEILING / 2 }, (_, i) => ({
    title: "",
    media_list_data: [],
    string_list_data: [
      {
        href: `https://www.instagram.com/synthetic_account_${i * 2}`,
        value: `synthetic_account_${i * 2}`,
        timestamp: 1735689600 + i,
      },
    ],
  }));

  const base = "connections/followers_and_following";
  const bytes = zipSync({
    [`${base}/following.json`]: strToU8(JSON.stringify(following)),
    [`${base}/followers_1.json`]: strToU8(JSON.stringify(followers)),
  });
  return new File([new Uint8Array(bytes)], "synthetic.zip");
}

describe("performance (§7.7, §10.3)", () => {
  it("parses and analyzes 7,500 accounts in under a second", async () => {
    const file = syntheticExport();
    const started = performance.now();
    const outcome = await analyzeExport(file);
    const elapsed = performance.now() - started;

    if (!outcome.ok)
      throw new Error(`expected ok, got ${outcome.failure.code}`);
    expect(outcome.result.counts.following).toBe(CEILING);
    expect(outcome.result.counts.nonFollowers).toBe(CEILING / 2);
    expect(elapsed).toBeLessThan(1000);
  });
});
